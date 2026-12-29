import { Injectable, Inject } from '@nestjs/common';
import {
  ASSET_REPOSITORY,
  AssetRepository,
  SITE_REPOSITORY,
  SiteRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  TenantContext,
  WORKFORCE_REPOSITORY,
  WorkforceRepository,
  PREDICTIVE_RISK_REPOSITORY,
  AssetRiskRepository,
  TASK_REPOSITORY,
  TaskRepository,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  WorkOrderType,
  WorkOrderStatus,
  EntityNotFoundError,
  type DowntimeRecord,
} from '@aiopsxpert/domain';
import { AssignmentEngine } from '@aiopsxpert/assignment';
import { calculateMTTR, calculateMTBF } from '@aiopsxpert/reporting';
import { DashboardResponse } from '@aiopsxpert/api-contracts';
import { CacheService, cacheKey, CACHE_TTL } from '@aiopsxpert/cache';

/** How many active work orders are read for the downtime and the list. */
const ACTIVE_WORK_ORDER_LIMIT = 100;

/** The figures that come from the assets, of the tenant or of one site. */
interface AssetFigures {
  totalAssets: number;
  activeSites: number;
  highRiskCount: number;
  downtime: DowntimeRecord[];
  monthlyCost: number;
}

@Injectable()
export class DashboardService {
  private readonly cache = CacheService.create();
  private readonly assignmentEngine = new AssignmentEngine();

  constructor(
    @Inject(ASSET_REPOSITORY) private readonly assetRepo: AssetRepository,
    @Inject(SITE_REPOSITORY) private readonly siteRepo: SiteRepository,
    @Inject(WORK_ORDER_REPOSITORY) private readonly woRepo: WorkOrderRepository,
    @Inject(WORKFORCE_REPOSITORY) private readonly workforceRepo: WorkforceRepository,
    @Inject(PREDICTIVE_RISK_REPOSITORY) private readonly riskRepo: AssetRiskRepository,
    @Inject(TASK_REPOSITORY) private readonly taskRepo: TaskRepository,
    @Inject(DOWNTIME_REPOSITORY) private readonly downtimeRepo: DowntimeRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  /** The figures of the tenant, or of one of its sites. Fails when the tenant does not have the site. */
  async getMetrics(requestedSiteId?: string): Promise<DashboardResponse> {
    const tenantId = this.tenantContext.tenantId;
    if (!requestedSiteId) return this.readCached(cacheKey.dashboard(tenantId), () => this.fetchMetrics(tenantId));

    const siteId = await this.findSiteId(tenantId, requestedSiteId);
    return this.readCached(cacheKey.dashboard(`${tenantId}:${siteId}`), () => this.fetchMetrics(tenantId, siteId));
  }

  /** Invalidate the dashboard cache for this tenant (call after WO status changes). */
  async invalidate(): Promise<void> {
    const tenantId = this.tenantContext.tenantId;
    await this.cache.flush(`dashboard:${tenantId}`);
  }

  private readCached(key: string, fetch: () => Promise<DashboardResponse>): Promise<DashboardResponse> {
    return this.cache.getOrSet(key, fetch, CACHE_TTL.dashboardMetrics);
  }

  /** The id as it is stored: a request may write it in capitals, which would match no asset. */
  private async findSiteId(tenantId: string, requestedSiteId: string): Promise<string> {
    const site = await this.siteRepo.findById(tenantId, requestedSiteId);
    if (!site) throw new EntityNotFoundError('Site', requestedSiteId);
    return site.id;
  }

  private async readTenantFigures(tenantId: string, downtimeSince: Date): Promise<AssetFigures> {
    const [totalAssets, activeSites, highRiskCount, downtime, monthlyCost] = await Promise.all([
      this.assetRepo.countByTenant(tenantId),
      this.siteRepo.countActive(tenantId),
      this.riskRepo.countHighRisk(tenantId),
      this.downtimeRepo.findByTenantSince(tenantId, downtimeSince),
      this.assetRepo.sumOwnershipCostByTenant(tenantId),
    ]);
    return { totalAssets, activeSites, highRiskCount, downtime, monthlyCost };
  }

  private async readSiteFigures(tenantId: string, siteId: string, downtimeSince: Date): Promise<AssetFigures> {
    const [tenantAssets, tenantDowntime] = await Promise.all([
      this.assetRepo.listAllByTenant(tenantId),
      this.downtimeRepo.findByTenantSince(tenantId, downtimeSince),
    ]);
    const assets = tenantAssets.filter((asset) => asset.siteId === siteId);
    const assetIds = new Set(assets.map((asset) => asset.id));
    // Whole hundredths, because adding fractions drifts from the sum that the database makes for the tenant.
    const costInHundredths = assets.reduce((sum, asset) => sum + Math.round((asset.ownershipCostPerMonth ?? 0) * 100), 0);

    return {
      totalAssets: assets.length,
      activeSites: 1,
      highRiskCount: await this.riskRepo.countHighRisk(tenantId, [...assetIds]),
      downtime: tenantDowntime.filter((record) => assetIds.has(record.assetId)),
      monthlyCost: costInHundredths / 100,
    };
  }

  private async fetchMetrics(tenantId: string, siteId?: string): Promise<DashboardResponse> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [figures, slaComplianceValue, activeCount, slaWarningCount, activeWorkOrders, sessions, users, workerLoadItems] =
      await Promise.all([
        siteId ? this.readSiteFigures(tenantId, siteId, thirtyDaysAgo) : this.readTenantFigures(tenantId, thirtyDaysAgo),
        this.woRepo.calculateSlaCompliance(tenantId),
        this.woRepo.countActiveWorkOrders(tenantId, siteId),
        this.woRepo.countSlaWarnings(tenantId),
        this.woRepo.listActiveWorkOrdersForDashboard(tenantId, ACTIVE_WORK_ORDER_LIMIT, siteId),
        this.workforceRepo.listActiveSessions(tenantId),
        this.workforceRepo.listUsersByTenant(tenantId),
        this.taskRepo.listActiveWorkerLoads(tenantId),
      ]);

    // Current downtime: sum of hours that breakdown/corrective WOs have been open.
    const breakdownTypes = new Set<WorkOrderType>([WorkOrderType.Breakdown]);
    const activeStatuses = new Set<WorkOrderStatus>([WorkOrderStatus.Assigned, WorkOrderStatus.InProgress]);
    const now = new Date();
    const totalDowntimeHours = activeWorkOrders
      .filter((wo) => breakdownTypes.has(wo.type) && activeStatuses.has(wo.status))
      .reduce((sum, wo) => sum + (now.getTime() - wo.createdAt.getTime()) / 3_600_000, 0);
    const currentDowntime =
      totalDowntimeHours < 1 ? `${Math.round(totalDowntimeHours * 60)}m` : `${totalDowntimeHours.toFixed(1)}h`;

    // SLA compliance: active WOs that are NOT in warning / breach state.
    // Uses live data: slaWarningCount / activeCount. Historical SLA rate requires slaDeadline
    // stored per WO — tracked in FEATURES.md as pending.
    const denominator = Math.max(activeCount, slaComplianceValue.totalCompleted, 1);
    const slaComplianceRate = Math.max(0, (1 - slaWarningCount / denominator) * 100);
    const slaCompliance = `${slaComplianceRate.toFixed(1)}%`;

    // Worker load scores from real task load data.
    const loadByUser: Record<string, number> = {};
    for (const u of users) {
      loadByUser[u.id] = this.assignmentEngine.calculateLoadScore(u.id, workerLoadItems);
    }
    const idleSessionUserIds = new Set(sessions.map((s) => s.userId));

    const totalPeriodMinutes = 30 * 24 * 60;
    const mttrMinutes = Math.round(calculateMTTR(figures.downtime));
    const mtbfMinutes = Math.round(calculateMTBF(figures.downtime, totalPeriodMinutes));

    return {
      metrics: {
        totalAssets: figures.totalAssets,
        activeSites: figures.activeSites,
        currentDowntime,
        slaCompliance,
        activeWorkOrders: activeCount,
        idleWorkers: sessions.length,
        slaWarnings: slaWarningCount,
        failedIntegrations: 0, // Requires IntegrationLogRepository — tracked in FEATURES.md
        predictiveRiskCount: figures.highRiskCount,
        mttrMinutes,
        mtbfMinutes,
        totalMonthlyAssetCost: figures.monthlyCost,
      },
      workerLoad: users.slice(0, 5).map((u) => ({
        userId: u.id,
        name: u.name,
        role: u.role,
        loadScore: loadByUser[u.id] ?? 0,
        isIdle: !idleSessionUserIds.has(u.id),
      })),
      activeWorkOrders: activeWorkOrders.slice(0, 10).map((wo) => ({
        id: wo.id,
        type: wo.type,
        priority: wo.priority,
        status: wo.status,
        progressPercentage: wo.progressPercentage,
      })),
      integrationLogs: [], // Requires IntegrationLogRepository — tracked in FEATURES.md
    };
  }
}
