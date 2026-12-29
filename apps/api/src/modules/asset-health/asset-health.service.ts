import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  ASSET_HEALTH_SCORE_REPOSITORY,
  AssetHealthRepository,
  AssetHealthScore,
  ASSET_REPOSITORY,
  AssetRepository,
  PM_SCHEDULE_REPOSITORY,
  PmScheduleRepository,
  PM_EXECUTION_LOG_REPOSITORY,
  PmExecutionLogRepository,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  CALIBRATION_RECORD_REPOSITORY,
  CalibrationRecordRepository,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CalibrationScheduleRepository,
  SPARE_PART_USAGE_REPOSITORY,
  SparePartUsageRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrderStatus,
  TenantContext,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { computeAssetHealthScore } from '@aiopsxpert/asset-health';
import { computeAssetReliability, type AssetReliabilityKpis } from '@aiopsxpert/reliability';

@Injectable()
export class AssetHealthService {
  private readonly logger = new Logger(AssetHealthService.name);

  constructor(
    @Inject(ASSET_HEALTH_SCORE_REPOSITORY)
    private readonly healthRepo: AssetHealthRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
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
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async getHealthScore(assetId: string): Promise<AssetHealthScore> {
    const tenantId = this.tenantId;
    const asset = await this.assetRepo.findById(tenantId, assetId);
    if (!asset) throw new EntityNotFoundError('Asset', assetId);

    const cached = await this.healthRepo.findLatest(tenantId, assetId);
    const now = new Date();
    if (cached && cached.validUntil > now) return cached;

    return this.recompute(tenantId, assetId, now);
  }

  async getHistory(assetId: string, days = 30): Promise<AssetHealthScore[]> {
    return this.healthRepo.findHistory(this.tenantId, assetId, days);
  }

  async getPortfolio(siteId?: string): Promise<AssetHealthScore[]> {
    return this.healthRepo.findPortfolio(this.tenantId, siteId);
  }

  async recomputeAll(tenantId: string): Promise<void> {
    const assets = await this.assetRepo.findAll(tenantId);
    const now = new Date();
    let ok = 0;
    let failed = 0;
    for (const asset of assets) {
      try {
        await this.recompute(tenantId, asset.id, now);
        ok++;
      } catch (err) {
        failed++;
        this.logger.warn(`Health recompute failed for asset ${asset.id}: ${err}`);
      }
    }
    this.logger.log(`Health recompute complete — ${ok} ok, ${failed} failed (tenant ${tenantId})`);
  }

  async getReliabilityKpis(assetId: string, windowDays = 90): Promise<AssetReliabilityKpis> {
    const tenantId = this.tenantId;
    const now = new Date();
    const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

    const [downtimes, allWos, spareUsages] = await Promise.all([
      this.downtimeRepo.findByAssetId(tenantId, assetId),
      this.woRepo.findByAsset(tenantId, assetId),
      this.spareUsageRepo.findByAsset(tenantId, assetId),
    ]);

    const downtimeEvents = downtimes
      .filter((d) => new Date(d.reportedAt) >= windowStart)
      .map((d) => ({
        startedAt: new Date(d.reportedAt),
        endedAt: d.endedAt ? new Date(d.endedAt) : undefined,
        isPlanned: !!d.isPlanned,
      }));

    const assetWos = allWos.filter((wo) =>
      wo.status === WorkOrderStatus.Completed &&
      wo.completedAt &&
      new Date(wo.completedAt) >= windowStart,
    );

    const closedWoTimes = assetWos.map((wo) => new Date(wo.completedAt!).getTime());
    const correctiveWorkOrders = assetWos.map((wo, i) => {
      const recurredWithin30Days = closedWoTimes.some(
        (t, j) => j !== i && Math.abs(t - closedWoTimes[i]) <= 30 * 24 * 60 * 60 * 1000,
      );
      return {
        createdAt: new Date(wo.createdAt),
        closedAt: wo.completedAt ? new Date(wo.completedAt) : undefined,
        isClosed: true,
        recurredWithin30Days,
      };
    });

    const spareUsagesInWindow = spareUsages
      .filter((u) => u.usedAt && new Date(u.usedAt) >= windowStart)
      .map((u) => ({ totalCost: (u as any).totalCost ?? 0 }));

    return computeAssetReliability({
      windowDays,
      downtimeEvents,
      correctiveWorkOrders,
      spareUsages: spareUsagesInWindow,
    });
  }

  private async recompute(tenantId: string, assetId: string, now: Date): Promise<AssetHealthScore> {
    const windowDays = 90;
    const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

    const [schedules, allLogsInWindow, downtimes, calibrationRecords, calibrationSchedules, spareUsages, allWos] =
      await Promise.all([
        this.pmScheduleRepo.findByAssetId(tenantId, assetId),
        this.pmLogRepo.findInDateRange(tenantId, windowStart, now),
        this.downtimeRepo.findByAssetId(tenantId, assetId),
        this.calibrationRecordRepo.findByAssetId(tenantId, assetId),
        this.calibrationScheduleRepo.findByAssetId(tenantId, assetId),
        this.spareUsageRepo.findByAsset(tenantId, assetId),
        this.woRepo.findByAsset(tenantId, assetId),
      ]);

    const scheduleIds = new Set(schedules.map((s) => s.id));
    const pmLogsInWindow = allLogsInWindow.filter((l) => scheduleIds.has(l.scheduleId));
    const totalPmCount = schedules.length;
    const completedPmCount = pmLogsInWindow.filter(
      (l) => (l as any).status === 'completed' || (l as any).status === 'approved',
    ).length;

    const downtimesInWindow = downtimes.filter(
      (d) => new Date(d.reportedAt) >= windowStart && !d.isPlanned,
    );
    const unplannedDowntimeCount = downtimesInWindow.length;

    const assetWos = allWos.filter((wo) => {
      // Only WOs on this asset that were closed in the window
      return (
        wo.status === WorkOrderStatus.Completed &&
        wo.completedAt &&
        new Date(wo.completedAt) >= windowStart
      );
    });

    let failureRecurrenceCount = 0;
    const closedWoDates = assetWos.map((wo) => new Date(wo.completedAt!).getTime());
    for (let i = 0; i < closedWoDates.length; i++) {
      for (let j = i + 1; j < closedWoDates.length; j++) {
        const diffDays = Math.abs(closedWoDates[j] - closedWoDates[i]) / (24 * 60 * 60 * 1000);
        if (diffDays <= 30) { failureRecurrenceCount++; break; }
      }
    }

    const lastCalibration = calibrationRecords.sort(
      (a, b) => new Date(b.calibratedAt).getTime() - new Date(a.calibratedAt).getTime(),
    )[0];
    const daysSinceLastCalibration = lastCalibration
      ? Math.floor((now.getTime() - new Date(lastCalibration.calibratedAt).getTime()) / (24 * 60 * 60 * 1000))
      : undefined;

    const activeCalibSchedule = calibrationSchedules.find(
      (s) => s.isActive && s.intervalType === 'days',
    );
    const calibrationIntervalDays = activeCalibSchedule?.intervalValue;

    const spareUsagesInWindow = spareUsages.filter(
      (u) => u.usedAt && new Date(u.usedAt) >= windowStart,
    );
    const spareUsageCount = spareUsagesInWindow.length;
    const sensorAnomalyCount = 0; // populated by predictive engine when available

    const score = computeAssetHealthScore({
      tenantId,
      assetId,
      now,
      windowDays,
      totalPmCount,
      completedPmCount,
      unplannedDowntimeCount,
      failureRecurrenceCount,
      daysSinceLastCalibration,
      calibrationIntervalDays,
      spareUsageCount,
      sensorAnomalyCount,
    });

    return this.healthRepo.save(score);
  }
}
