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
  PmExecutionLog,
  PmRequiredPart,
  StandardEventType,
  EventBus
} from '@aiopsxpert/domain';
import { PmScheduleEngine, PmRecoveryEngine, RecurrenceEngine, assetIdsOf } from './index';
// Ids are plain uuids, never createId('<prefix>'): the pm_execution_log table stores id as uuid.
import { createId } from '@aiopsxpert/utils';
import dayjs from 'dayjs';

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
    private readonly eventBus: Pick<EventBus, 'publish'>
  ) {}

  /**
   * Processes a single PM Schedule that is due.
   * Ensures idempotency via database constraints on PmExecutionLog. A cycle that failed is tried again.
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
            this.eventBus.publish({
                tenantId,
                eventType: 'PmLowStockAlert',
                sourceSystem: 'mms-api',
                payload: { scheduleId: schedule.id, parts: schedule.requiredParts.map(({ partId, quantity }) => ({ partId, quantity })) }
            });
        }
    }

    let newWorkOrder: WorkOrder | undefined;
    try {
      newWorkOrder = await this.unitOfWork.runInTransaction(async () => {
        // 1. Check Idempotency
        const existingLog = await this.executionLogRepo.findByIdempotencyKey(tenantId, log.idempotencyKey);
        if (existingLog && existingLog.status !== 'failed') {
          // Already processed this cycle.
          return undefined;
        }
        if (existingLog) {
          // The key of a cycle is unique, so a retry updates the failed entry.
          log.id = existingLog.id;
        }

        // 2. Save Work Order if generated
        let savedWorkOrder: WorkOrder | undefined;
        if (workOrder) {
          // The failed attempt may have got as far as storing its work order.
          workOrder.id = existingLog?.workOrderId ?? workOrder.id;
          log.workOrderId = workOrder.id;
          savedWorkOrder = await this.saveWorkOrderOnce(workOrder as WorkOrder, schedule);
        }

        // 3. Save Execution Log
        await this.executionLogRepo.save(log);

        // 4. Update Schedule Next Due Date & Meter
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
        return savedWorkOrder;
      });
    } catch (error) {
      await this.saveFailedLog(log, error);
      throw error;
    }

    // 5. Publish Event. Outside the try: the cycle is done, even if the announcement fails.
    if (newWorkOrder) {
      await this.eventBus.publish({
        tenantId,
        eventType: StandardEventType.WorkOrderCreated,
        sourceSystem: 'mms-api',
        payload: { workOrderId: newWorkOrder.id, type: newWorkOrder.type, priority: newWorkOrder.priority }
      });
    }
  }

  /** Saves only what is not stored yet: someone may already work on the work order of a failed attempt. */
  private async saveWorkOrderOnce(workOrder: WorkOrder, schedule: MaintenanceSchedule): Promise<WorkOrder> {
    const { tenantId, id: workOrderId } = workOrder;
    const storedWorkOrder = await this.woRepo.findById(tenantId, workOrderId);
    const savedWorkOrder = storedWorkOrder ?? (await this.woRepo.saveWorkOrder(workOrder));

    const storedLinks = await this.woRepo.listWorkOrderAssetsByWorkOrderId(tenantId, workOrderId);
    const linkedAssetIds = storedLinks.map((link) => link.assetId);
    for (const assetId of assetIdsOf(schedule)) {
      if (linkedAssetIds.includes(assetId)) continue;
      await this.woRepo.saveWorkOrderAsset({ id: createId(), tenantId, workOrderId, assetId });
    }
    return savedWorkOrder;
  }

  /** Never throws, so that the caller can report the error that made the cycle fail. */
  private async saveFailedLog(log: PmExecutionLog, error: unknown): Promise<void> {
    log.status = 'failed';
    log.failureReason = error instanceof Error ? error.message : String(error);
    try {
      await this.executionLogRepo.save(log);
    } catch (saveError) {
      reportFailure('Failed to save the failed entry of a PM schedule', log, saveError);
    }
  }

  /**
   * Recovers missed PMs (e.g., if cron was down). One that fails is reported and does not stop the others.
   */
  async recoverMissedExecutions(tenantId: string, now: Date = new Date()): Promise<void> {
     // Find schedules that are active and due before now
     const missed = await this.pmScheduleRepo.findMissed(tenantId, now);
     
     for (const schedule of missed) {
        try {
          await this.recoverMissedExecution(tenantId, schedule, now);
        } catch (error) {
          reportFailure('Failed to process a due PM schedule', { tenantId, scheduleId: schedule.id }, error);
        }
     }
  }

  private async recoverMissedExecution(tenantId: string, schedule: MaintenanceSchedule, now: Date): Promise<void> {
    const action = this.recoveryEngine.resolveRecoveryAction(schedule, schedule.nextDueDate!, now);

    if (action === 'skip') {
        await this.skipMissed(tenantId, schedule, now);
    } else {
        await this.processDueSchedule(tenantId, schedule, now);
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

      const nextDueDate = schedule.rrule
          ? this.recurrenceEngine.getNextOccurrences(schedule.rrule, now, tz, 1).at(0)
          : this.recurrenceEngine.calculateNextDueDate(schedule, now, tz);

      await this.unitOfWork.runInTransaction(async () => {
          const existingLog = await this.executionLogRepo.findByIdempotencyKey(tenantId, log.idempotencyKey);
          if (!existingLog) {
              await this.executionLogRepo.save(log);
          }

          // Move to next due date, also when an earlier run stored the entry and then failed.
          if (nextDueDate) {
              schedule.nextDueDate = nextDueDate;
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

/** Writes to stderr like the in-process event bus does, because this library has no logger. */
function reportFailure(message: string, schedule: { tenantId: string; scheduleId: string }, error: unknown): void {
  const { tenantId, scheduleId } = schedule;
  const err = error instanceof Error ? { message: error.message, stack: error.stack } : String(error);
  process.stderr.write(JSON.stringify({ level: 'error', msg: message, tenantId, scheduleId, err, time: Date.now() }) + '\n');
}
