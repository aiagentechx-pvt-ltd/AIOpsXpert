import { 
  MaintenanceSchedule, 
  PmExecutionLogRepository, 
  PmScheduleRepository, 
  WorkOrderRepository, 
  TenantConfigRepository,
  TenantConfig,
  WorkOrder,
  UnitOfWork,
  SparePartRepository,
  PmRequiredPart
} from '@aiopsxpert/domain';
import { PmScheduleEngine, PmRecoveryEngine, RecurrenceEngine } from './index';
// Ids are plain uuids, never createId('<prefix>'): the pm_execution_log table stores id as uuid.
import { createId } from '@aiopsxpert/utils';
import dayjs from 'dayjs';
interface EventBus { publish(event: any): void; }

export class PmGenerationOrchestrator {
  constructor(
    private readonly pmEngine: PmScheduleEngine,
    private readonly pmScheduleRepo: PmScheduleRepository,
    private readonly executionLogRepo: PmExecutionLogRepository,
    private readonly woRepo: WorkOrderRepository,
    private readonly tenantConfigRepo: TenantConfigRepository,
    private readonly partRepo: SparePartRepository,
    private readonly recoveryEngine: PmRecoveryEngine,
    private readonly recurrenceEngine: RecurrenceEngine,
    private readonly unitOfWork: UnitOfWork,
    private readonly eventBus: EventBus
  ) {}

  /**
   * Processes a single PM Schedule that is due.
   * Ensures idempotency via database constraints on PmExecutionLog.
   */
  async processDueSchedule(tenantId: string, schedule: MaintenanceSchedule, now: Date = new Date(), currentMeterValue?: number): Promise<void> {
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    if (!tenantConfig) {
      throw new Error(`Tenant config not found for tenant: ${tenantId}`);
    }

    // Task 1.3: Shift Awareness
    if (schedule.rrule && !this.recurrenceEngine.shouldGenerateForShift(schedule.rrule, now, tenantConfig.defaultTimezone)) {
       // Optional: Log that we checked and it's not the right shift window yet
       return;
    }

    const { log, workOrder, nextDueDate, nextDueOdometer, nextDueRuntimeHours } = this.pmEngine.prepareGeneration(schedule, tenantConfig, now, currentMeterValue);

    // Task 2.1: Inventory Integration
    if (workOrder && schedule.requiredParts?.length) {
        const hasStock = await this.checkStock(tenantId, schedule.requiredParts);
        if (!hasStock) {
            workOrder.status = 'waiting_for_parts' as any;
            this.eventBus.publish({
                tenantId,
                eventType: 'PmLowStockAlert',
                sourceSystem: 'mms-api',
                payload: { scheduleId: schedule.id, parts: schedule.requiredParts }
            });
        }
    }

    await this.unitOfWork.runInTransaction(async () => {
      // 1. Check Idempotency
      const existingLog = await this.executionLogRepo.findByIdempotencyKey(tenantId, log.idempotencyKey);
      if (existingLog) {
        // Already processed this cycle. 
        return;
      }

      try {
        // 3. Save Work Order if generated
        if (workOrder) {
          await this.woRepo.saveWorkOrder(workOrder as WorkOrder);
        }

        // 4. Save Execution Log
        await this.executionLogRepo.save(log);

        // 5. Update Schedule Next Due Date & Meter
        schedule.lastExecutedDate = now;
        if (nextDueDate) {
           schedule.nextDueDate = nextDueDate;
        }
        if (nextDueOdometer) {
            schedule.nextDueOdometer = nextDueOdometer;
        }
        if (nextDueRuntimeHours) {
            schedule.nextDueRuntimeHours = nextDueRuntimeHours;
        }
        
        if (currentMeterValue !== undefined) {
            if (schedule.intervalType === 'odometer_km' || schedule.intervalType === 'odometer_miles') {
                schedule.lastExecutedOdometer = currentMeterValue;
            } else if (schedule.intervalType === 'runtime_hours') {
                schedule.lastExecutedRuntimeHours = currentMeterValue;
            }
        }
        await this.pmScheduleRepo.save(schedule);

        // 6. Publish Event
        if (workOrder) {
           this.eventBus.publish({ type: 'WorkOrderCreated', payload: { workOrderId: workOrder.id, tenantId } } as any);
        }

      } catch (error) {
         // Log failure and potentially save a failed execution log
         log.status = 'failed';
         log.failureReason = error instanceof Error ? error.message : String(error);
         try {
             await this.executionLogRepo.save(log);
         } catch (e) {
             console.error('Failed to save failed execution log', e);
         }
         throw error;
      }
    });
  }

  /**
   * Recovers missed PMs (e.g., if cron was down).
   */
  async recoverMissedExecutions(tenantId: string, now: Date = new Date()): Promise<void> {
     // Find schedules that are active and due before now
     const missed = await this.pmScheduleRepo.findMissed(tenantId, now);
     
     for (const schedule of missed) {
        const action = this.recoveryEngine.resolveRecoveryAction(schedule, schedule.nextDueDate!, now);
        
        if (action === 'skip') {
            await this.skipMissed(tenantId, schedule, now);
        } else {
            await this.processDueSchedule(tenantId, schedule, now);
        }
     }
  }

  private async skipMissed(tenantId: string, schedule: MaintenanceSchedule, now: Date): Promise<void> {
      const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
      const tz = tenantConfig?.defaultTimezone || 'UTC';
      
      const log = {
          id: createId(),
          tenantId,
          scheduleId: schedule.id,
          executionDate: now,
          scheduledDate: schedule.nextDueDate!,
          idempotencyKey: `pm-skip:${tenantId}:${schedule.id}:${dayjs(schedule.nextDueDate).format('YYYY-MM-DD')}`,
          status: 'skipped' as const,
          skipReason: 'Smart recovery: Missed by more than 2x interval',
          generatedBy: 'system-recovery',
          createdAt: now
      };

      await this.unitOfWork.runInTransaction(async () => {
          await this.executionLogRepo.save(log as any);
          
          // Move to next due date
          const nextOccurrences = this.recurrenceEngine.getNextOccurrences(schedule.rrule!, now, tz, 1);
          if (nextOccurrences.length > 0) {
              schedule.nextDueDate = nextOccurrences[0];
              await this.pmScheduleRepo.save(schedule);
          }
      });
  }

  private async checkStock(tenantId: string, requiredParts: PmRequiredPart[]): Promise<boolean> {
      for (const req of requiredParts) {
          const part = await this.partRepo.findById(tenantId, req.partId);
          if (!part || part.currentStock < req.quantity) {
              return false;
          }
      }
      return true;
  }
}
