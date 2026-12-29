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
} from '@aiopsxpert/domain';
import { AssignmentEngine } from '@aiopsxpert/assignment';
import { calculateMTTR, calculateMTBF } from '@aiopsxpert/reporting';
import { DashboardResponse } from '@aiopsxpert/api-contracts';
import { CacheService, cacheKey, CACHE_TTL } from '@aiopsxpert/cache';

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

  async getMetrics(siteId?: string): Promise<DashboardResponse> {
    const tenantId = this.tenantContext.tenantId;
    const ck = cacheKey.dashboard(siteId ? `${tenantId}:${siteId}` : tenantId);

    return this.cache.getOrSet(ck, () => this.fetchMetrics(tenantId, siteId), CACHE_TTL.dashboardMetrics);
  }

  /** Invalidate the dashboard cache for this tenant (call after WO status changes). */
  async invalidate(): Promise<void> {
    const tenantId = this.tenantContext.tenantId;
    await this.cache.flush(`dashboard:${tenantId}`);
  }

  private async fetchMetrics(tenantId: string, siteId?: string): Promise<DashboardResponse> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    let [
      totalAssets,
      activeSites,
      slaComplianceValue,
      activeCount,
      slaWarningCount,
      activeWorkOrders,
      sessions,
      users,
      highRiskCount,
      workerLoadItems,
      recentDowntime,
      totalMonthlyAssetCost,
    ] = await Promise.all([
      this.assetRepo.countByTenant(tenantId),
      this.siteRepo.countActive(tenantId),
      this.woRepo.calculateSlaCompliance(tenantId),
      this.woRepo.countActiveWorkOrders(tenantId),
      this.woRepo.countSlaWarnings(tenantId),
      this.woRepo.listActiveWorkOrdersForDashboard(tenantId, 100),
      this.workforceRepo.listActiveSessions(tenantId),
      this.workforceRepo.listUsersByTenant(tenantId),
      this.riskRepo.countHighRisk(tenantId),
      this.taskRepo.listActiveWorkerLoads(tenantId),
      this.downtimeRepo.findByTenantSince(tenantId, thirtyDaysAgo),
      this.assetRepo.sumOwnershipCostByTenant(tenantId),
    ]);

    if (siteId) {
      activeWorkOrders = activeWorkOrders.filter((wo) => wo.siteId === siteId);
      activeCount = activeWorkOrders.length;
    }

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
    const mttrMinutes = Math.round(calculateMTTR(recentDowntime));
    const mtbfMinutes = Math.round(calculateMTBF(recentDowntime, totalPeriodMinutes));

    return {
      metrics: {
        totalAssets,
        activeSites,
        currentDowntime,
        slaCompliance,
        activeWorkOrders: activeCount,
        idleWorkers: sessions.length,
        slaWarnings: slaWarningCount,
        failedIntegrations: 0, // Requires IntegrationLogRepository — tracked in FEATURES.md
        predictiveRiskCount: highRiskCount,
        mttrMinutes,
        mtbfMinutes,
        totalMonthlyAssetCost,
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
