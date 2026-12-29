import { Injectable, Inject } from '@nestjs/common';
import {
  ASSET_HEALTH_SCORE_REPOSITORY,
  AssetHealthRepository,
  AssetHealthScore,
  ASSET_REPOSITORY,
  AssetRepository,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  SPARE_PART_USAGE_REPOSITORY,
  SparePartUsageRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrderStatus,
  TenantContext,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { computeAssetReliability, type AssetReliabilityKpis } from '@aiopsxpert/reliability';
import { AssetHealthCalculator } from './asset-health.calculator';

@Injectable()
export class AssetHealthService {
  constructor(
    @Inject(ASSET_HEALTH_SCORE_REPOSITORY)
    private readonly healthRepo: AssetHealthRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepo: DowntimeRepository,
    @Inject(SPARE_PART_USAGE_REPOSITORY)
    private readonly spareUsageRepo: SparePartUsageRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
    private readonly calculator: AssetHealthCalculator,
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

    const maintenanceLog = await this.calculator.readMaintenanceLog(tenantId, now);
    return this.calculator.computeAndSave({ tenantId, assetId, now, maintenanceLog });
  }

  async getHistory(assetId: string, days = 30): Promise<AssetHealthScore[]> {
    return this.healthRepo.findHistory(this.tenantId, assetId, days);
  }

  async getPortfolio(siteId?: string): Promise<AssetHealthScore[]> {
    return this.healthRepo.findPortfolio(this.tenantId, siteId);
  }

  async getReliabilityKpis(assetId: string, windowDays = 90): Promise<AssetReliabilityKpis> {
    const tenantId = this.tenantId;
    const now = new Date();
    const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

    const [downtimes, workOrdersOfAsset, spareUsages] = await Promise.all([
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

    const assetWos = workOrdersOfAsset.filter(
      (wo) => wo.status === WorkOrderStatus.Completed && wo.completedAt && new Date(wo.completedAt) >= windowStart,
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
}
