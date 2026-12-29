import { Inject, Injectable } from '@nestjs/common';
import {
  ASSET_HEALTH_SCORE_REPOSITORY,
  AssetHealthRepository,
  AssetHealthScore,
  CALIBRATION_RECORD_REPOSITORY,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CalibrationRecord,
  CalibrationRecordRepository,
  CalibrationScheduleRepository,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  PM_EXECUTION_LOG_REPOSITORY,
  PM_SCHEDULE_REPOSITORY,
  PmExecutionLog,
  PmExecutionLogRepository,
  PmScheduleRepository,
  SPARE_PART_USAGE_REPOSITORY,
  SparePartUsageRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrder,
  WorkOrderRepository,
  WorkOrderStatus,
} from '@aiopsxpert/domain';
import { computeAssetHealthScore } from '@aiopsxpert/asset-health';

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 90;
const RECURRENCE_DAYS = 30;
/** `PmExecutionLog` knows neither status, so for now no maintenance counts as done. The formula is as it was. */
const DONE_PM_STATUSES: readonly string[] = ['completed', 'approved'];

interface AssetToCompute {
  tenantId: string;
  assetId: string;
  now: Date;
  /** From `readMaintenanceLog`. It is of the whole tenant, so that a run over many assets reads it once. */
  maintenanceLog: PmExecutionLog[];
}

/**
 * Computes and saves the health score of one asset. Must not inject `TenantContext`: the nightly run has no request,
 * and a class that needs one cannot be resolved without it.
 */
@Injectable()
export class AssetHealthCalculator {
  constructor(
    @Inject(ASSET_HEALTH_SCORE_REPOSITORY)
    private readonly healthRepo: AssetHealthRepository,
    @Inject(PM_SCHEDULE_REPOSITORY)
    private readonly pmScheduleRepo: PmScheduleRepository,
    @Inject(PM_EXECUTION_LOG_REPOSITORY)
    private readonly pmLogRepo: PmExecutionLogRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepo: DowntimeRepository,
    @Inject(CALIBRATION_RECORD_REPOSITORY)
    private readonly calibrationRecordRepo: CalibrationRecordRepository,
    @Inject(CALIBRATION_SCHEDULE_REPOSITORY)
    private readonly calibrationScheduleRepo: CalibrationScheduleRepository,
    @Inject(SPARE_PART_USAGE_REPOSITORY)
    private readonly spareUsageRepo: SparePartUsageRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
  ) {}

  /** The tenant's preventive maintenance in the days that count for a score. */
  async readMaintenanceLog(tenantId: string, now: Date): Promise<PmExecutionLog[]> {
    return this.pmLogRepo.findInDateRange(tenantId, windowStart(now), now);
  }

  async computeAndSave({ tenantId, assetId, now, maintenanceLog }: AssetToCompute): Promise<AssetHealthScore> {
    const [schedules, downtimes, calibrationRecords, calibrationSchedules, spareUsages, workOrders] = await Promise.all([
      this.pmScheduleRepo.findByAssetId(tenantId, assetId),
      this.downtimeRepo.findByAssetId(tenantId, assetId),
      this.calibrationRecordRepo.findByAssetId(tenantId, assetId),
      this.calibrationScheduleRepo.findByAssetId(tenantId, assetId),
      this.spareUsageRepo.findByAsset(tenantId, assetId),
      this.woRepo.findByAsset(tenantId, assetId),
    ]);
    const windowStartAt = windowStart(now);
    const scheduleIds = new Set(schedules.map((schedule) => schedule.id));

    const score = computeAssetHealthScore({
      tenantId,
      assetId,
      now,
      windowDays: WINDOW_DAYS,
      totalPmCount: schedules.length,
      completedPmCount: maintenanceLog.filter(
        (entry) => scheduleIds.has(entry.scheduleId) && DONE_PM_STATUSES.includes(entry.status),
      ).length,
      unplannedDowntimeCount: downtimes.filter(
        (downtime) => new Date(downtime.reportedAt) >= windowStartAt && !downtime.isPlanned,
      ).length,
      failureRecurrenceCount: countRecurringFailures(workOrders, windowStartAt),
      daysSinceLastCalibration: daysSinceLastCalibration(calibrationRecords, now),
      calibrationIntervalDays: calibrationSchedules.find((schedule) => schedule.isActive && schedule.intervalType === 'days')
        ?.intervalValue,
      spareUsageCount: spareUsages.filter((usage) => usage.usedAt && new Date(usage.usedAt) >= windowStartAt).length,
      // Populated by the predictive engine when available.
      sensorAnomalyCount: 0,
    });

    return this.healthRepo.save(score);
  }
}

function windowStart(now: Date): Date {
  return new Date(now.getTime() - WINDOW_DAYS * DAY_MS);
}

/** Two repairs of one asset shortly after each other count as one failure that came back. */
function countRecurringFailures(workOrders: WorkOrder[], windowStartAt: Date): number {
  const completedTimes = workOrders
    .filter((workOrder) => workOrder.status === WorkOrderStatus.Completed)
    .flatMap(({ completedAt }) => (completedAt ? [new Date(completedAt).getTime()] : []))
    .filter((time) => time >= windowStartAt.getTime());
  return completedTimes.filter((time, index) =>
    completedTimes.slice(index + 1).some((other) => Math.abs(other - time) <= RECURRENCE_DAYS * DAY_MS),
  ).length;
}

function daysSinceLastCalibration(records: CalibrationRecord[], now: Date): number | undefined {
  if (records.length === 0) return undefined;
  const lastCalibratedAt = Math.max(...records.map((record) => new Date(record.calibratedAt).getTime()));
  return Math.floor((now.getTime() - lastCalibratedAt) / DAY_MS);
}
