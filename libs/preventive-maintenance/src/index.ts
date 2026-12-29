export { PmLifecycleEngine } from './pm-lifecycle.engine';
export { PmRecoveryEngine } from './pm-recovery.engine';
export { PmNumberingEngine } from './pm-numbering.engine';
export { PmGenerationOrchestrator } from './pm-generation.orchestrator';
export { RecurrenceEngine } from './recurrence.engine';
export { INDIA_FACTORY_ACT_TEMPLATES, instantiateIndiaTemplates } from './india-factory-act-templates';
export { applyAemRiskAdjustment, classifyAemRisk, type PmExecutionHistory } from './aem-risk.engine';
import { MaintenanceSchedule, WorkOrder, WorkOrderType, WorkOrderStatus, PmExecutionLog, TenantConfig } from '@aiopsxpert/domain';
import { RecurrenceEngine } from './recurrence.engine';
// Ids are plain uuids, never createId('<prefix>'): the work_order and pm_execution_log tables store id as uuid.
import { createId } from '@aiopsxpert/utils';
import dayjs from 'dayjs';

export class PmScheduleEngine {
  constructor(private readonly recurrenceEngine: RecurrenceEngine) {}

  /**
   * Identifies which schedules are due or overdue based on time.
   */
  evaluateDueSchedules(schedules: MaintenanceSchedule[], now: Date = new Date()): MaintenanceSchedule[] {
    return schedules.filter((s) => s.isActive && s.nextDueDate && dayjs(s.nextDueDate).isBefore(dayjs(now).add(1, 'second')));
  }

  createWorkOrderFromSchedule(schedule: MaintenanceSchedule, tenantId: string, userId: string): Partial<WorkOrder> {
    return {
      id: createId(),
      tenantId,
      siteId: schedule.siteId,
      title: `PM: ${schedule.name}`,
      description: schedule.description || `Generated from PM Schedule ${schedule.code}`,
      type: WorkOrderType.Maintenance,
      priority: schedule.priorityOverride || ('medium' as any),
      status: WorkOrderStatus.Created,
      createdBy: userId,
      createdAt: new Date(),
      requiredParts: schedule.requiredParts,
    };
  }

  /** The assets a schedule is for, each once. */
  assetIdsOf(schedule: MaintenanceSchedule): string[] {
    return [...new Set([schedule.assetId, ...(schedule.assetIds ?? [])])];
  }

  /**
   * Identifies which schedules are due based on meter readings.
   */
  evaluateMeterDue(schedules: MaintenanceSchedule[], meterType: string, currentMeterValue: number): MaintenanceSchedule[] {
    return schedules.filter((s) => {
      if (!s.isActive) return false;
      if (s.dualTriggerMode === 'time_only') return false;

      if (meterType === 'odometer_km' || meterType === 'odometer_miles') {
        return s.nextDueOdometer && currentMeterValue >= s.nextDueOdometer;
      }
      if (meterType === 'runtime_hours') {
        return s.nextDueRuntimeHours && currentMeterValue >= s.nextDueRuntimeHours;
      }
      return false;
    });
  }

  /**
   * The key of a cycle. A schedule can be due more than once a day, so the key names the due time.
   * Format: pm-cycle:{tenantId}:{scheduleId}:{YYYY-MM-DDTHH:mmZ}
   */
  generateIdempotencyKey(tenantId: string, scheduleId: string, dueAt: Date): string {
    return `pm-cycle:${tenantId}:${scheduleId}:${toUtcMinute(dueAt)}`;
  }

  /**
   * The key of a cycle that was missed for too long and is skipped.
   * Format: pm-skip:{tenantId}:{scheduleId}:{YYYY-MM-DDTHH:mmZ}
   */
  generateSkipKey(tenantId: string, scheduleId: string, dueAt: Date): string {
    return `pm-skip:${tenantId}:${scheduleId}:${toUtcMinute(dueAt)}`;
  }

  /**
   * Prepares execution log and work order for a due schedule.
   * Callers must verify the idempotencyKey does not already exist in DB.
   */
  prepareGeneration(
    schedule: MaintenanceSchedule,
    tenantConfig: TenantConfig,
    now: Date = new Date(),
    currentMeterValue?: number,
  ): {
    log: PmExecutionLog;
    workOrder?: Partial<WorkOrder>;
    nextDueDate?: Date;
    nextDueOdometer?: number;
    nextDueRuntimeHours?: number;
  } {
    const tz = tenantConfig.defaultTimezone;
    let idempotencyKey: string;
    if (currentMeterValue !== undefined) {
      const roundedValue = Math.floor(currentMeterValue / schedule.intervalValue) * schedule.intervalValue;
      idempotencyKey = `pm-meter:${schedule.tenantId}:${schedule.id}:${roundedValue}`;
    } else {
      idempotencyKey = this.generateIdempotencyKey(schedule.tenantId, schedule.id, schedule.nextDueDate || now);
    }

    const log: PmExecutionLog = {
      id: createId(),
      tenantId: schedule.tenantId,
      scheduleId: schedule.id,
      executionDate: now,
      scheduledDate: schedule.nextDueDate || now,
      idempotencyKey,
      status: 'generated',
      generatedBy: 'system-cron',
      meterValueAtExecution: currentMeterValue,
      createdAt: now,
    };

    let workOrder: Partial<WorkOrder> | undefined;

    if (schedule.autoCreateWorkOrder) {
      workOrder = {
        id: createId(),
        tenantId: schedule.tenantId,
        siteId: schedule.siteId,
        type: WorkOrderType.Maintenance,
        priority: schedule.priorityOverride || ('medium' as any),
        status: tenantConfig.pmAutoApproval ? WorkOrderStatus.Created : WorkOrderStatus.Draft,
        createdBy: 'system-cron',
        createdAt: now,
        progressPercentage: 0,
        reassignmentCount: 0,
        version: 1,
        title: `PM: ${schedule.name}`,
        description: schedule.description || `Generated from PM Schedule ${schedule.code}`,
        requiredParts: schedule.requiredParts,
      };
      log.workOrderId = workOrder.id;
    }

    // Calculate next due date
    let nextDueDate: Date | undefined;
    let nextDueOdometer: number | undefined;
    let nextDueRuntimeHours: number | undefined;

    if (schedule.rrule || schedule.intervalType === 'days' || schedule.intervalType === 'hours') {
      // A meter reading can start a cycle long before its due time, so the next one counts from the run:
      // without a due time, the engine does that.
      const dueAt = currentMeterValue === undefined ? schedule.nextDueDate : undefined;
      nextDueDate = this.recurrenceEngine.calculateNextPlannedDate({ ...schedule, nextDueDate: dueAt }, now, tz);
    }

    if (schedule.intervalType === 'odometer_km' || schedule.intervalType === 'odometer_miles') {
      nextDueOdometer = (currentMeterValue || schedule.lastExecutedOdometer || 0) + schedule.intervalValue;
    } else if (schedule.intervalType === 'runtime_hours') {
      nextDueRuntimeHours = (currentMeterValue || schedule.lastExecutedRuntimeHours || 0) + schedule.intervalValue;
    }

    return { log, workOrder, nextDueDate, nextDueOdometer, nextDueRuntimeHours };
  }
}

/**
 * Such as 2026-12-29T06:00Z. In UTC, so that every server and every tenant setting gives the same key.
 * Without seconds, because no schedule is due twice in a minute.
 */
function toUtcMinute(time: Date): string {
  return dayjs(time).utc().format('YYYY-MM-DDTHH:mm[Z]');
}
