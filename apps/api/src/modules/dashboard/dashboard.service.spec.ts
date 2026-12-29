import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EntityNotFoundError,
  TenantContext,
  WorkOrderStatus,
  WorkOrderType,
  type Asset,
  type DowntimeRecord,
  type WorkOrder,
} from '@aiopsxpert/domain';
import { DashboardService } from './dashboard.service';

const TENANT_ID = 'tenant-a';
const PUNE = 'aaaaaaaa-0000-4000-8000-000000000001';
const DELHI = 'aaaaaaaa-0000-4000-8000-000000000002';
const EMPTY_SITE = 'aaaaaaaa-0000-4000-8000-000000000003';
const SITE_OF_OTHER_TENANT = 'bbbbbbbb-0000-4000-8000-000000000001';

const NOW = new Date('2026-12-29T12:00:00Z');
const HOUR_MS = 3_600_000;

const SITES = [PUNE, DELHI, EMPTY_SITE].map((id) => ({ id, tenantId: TENANT_ID }));

const ASSETS = [
  { id: 'press', siteId: PUNE, ownershipCostPerMonth: 0.1 },
  { id: 'lathe', siteId: PUNE, ownershipCostPerMonth: 0.2 },
  { id: 'crane', siteId: DELHI, ownershipCostPerMonth: 1000 },
] as Asset[];

const DOWNTIME = [
  { assetId: 'press', durationMinutes: 60, isPlanned: false },
  { assetId: 'crane', durationMinutes: 240, isPlanned: false },
  { assetId: 'crane', durationMinutes: 120, isPlanned: false },
] as DowntimeRecord[];

const HIGH_RISK_ASSET_IDS = ['press', 'crane', 'deleted-asset'];

const OPEN_WORK_ORDERS = [openBreakdown(PUNE, 2), openBreakdown(DELHI, 5), openBreakdown(DELHI, 1)];

function openBreakdown(siteId: string, openForHours: number): WorkOrder {
  return {
    siteId,
    type: WorkOrderType.Breakdown,
    status: WorkOrderStatus.InProgress,
    createdAt: new Date(NOW.getTime() - openForHours * HOUR_MS),
  } as WorkOrder;
}

/** Answers like the database: the rows of a site only when one is asked for. */
function workOrdersOf(siteId?: string): WorkOrder[] {
  return OPEN_WORK_ORDERS.filter((workOrder) => siteId === undefined || workOrder.siteId === siteId);
}

function createService(): DashboardService {
  const assetRepo = {
    countByTenant: async () => ASSETS.length,
    sumOwnershipCostByTenant: async () => 1000.3,
    listAllByTenant: async () => ASSETS,
  };
  const siteRepo = {
    countActive: async () => SITES.length,
    // PostgreSQL compares uuids without regard to capitals.
    findById: async (tenantId: string, id: string) =>
      SITES.find((site) => site.tenantId === tenantId && site.id === id.toLowerCase()) ?? null,
  };
  const workOrderRepo = {
    countActiveWorkOrders: async (_tenantId: string, siteId?: string) => workOrdersOf(siteId).length,
    listActiveWorkOrdersForDashboard: async (_tenantId: string, _limit: number, siteId?: string) => workOrdersOf(siteId),
  };
  const workforceRepo = { listActiveSessions: async () => [], listUsersByTenant: async () => [] };
  const riskRepo = {
    countHighRisk: async (_tenantId: string, assetIds: string[] = HIGH_RISK_ASSET_IDS) =>
      HIGH_RISK_ASSET_IDS.filter((assetId) => assetIds.includes(assetId)).length,
  };
  const taskRepo = {
    listActiveWorkerLoads: async () => [],
    countCompletedSlaTasks,
    countSlaBreachedTasks,
  };
  const dependencies = [
    assetRepo,
    siteRepo,
    workOrderRepo,
    workforceRepo,
    riskRepo,
    taskRepo,
    { findByTenantSince: async () => DOWNTIME },
    { tenantId: TENANT_ID } as TenantContext,
  ];
  return new DashboardService(...(dependencies as unknown as ConstructorParameters<typeof DashboardService>));
}

const countCompletedSlaTasks = vi.fn();
const countSlaBreachedTasks = vi.fn();

describe('the figures of the dashboard', () => {
  let service: DashboardService;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    countCompletedSlaTasks.mockReset().mockResolvedValue({ total: 0, slaBreached: 0 });
    countSlaBreachedTasks.mockReset().mockResolvedValue(0);
    service = createService();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    { figure: 'totalAssets', expected: 2 },
    { figure: 'activeSites', expected: 1 },
    { figure: 'activeWorkOrders', expected: 1 },
    { figure: 'currentDowntime', expected: '2.0h' },
    { figure: 'predictiveRiskCount', expected: 1 },
    { figure: 'mttrMinutes', expected: 60 },
    { figure: 'mtbfMinutes', expected: 43_140 },
    { figure: 'totalMonthlyAssetCost', expected: 0.3 },
  ] as const)('#497 TC1 $figure counts only the chosen site', async ({ figure, expected }) => {
    const { metrics } = await service.getMetrics(PUNE);

    expect(metrics).toHaveProperty(figure, expected);
  });

  it('#497 TC2 an unknown site is refused', async () => {
    await expect(service.getMetrics(SITE_OF_OTHER_TENANT)).rejects.toThrow(EntityNotFoundError);
  });

  it("#497 TC3 without a site the figures are the tenant's", async () => {
    const { metrics } = await service.getMetrics();

    expect(metrics).toMatchObject({
      totalAssets: 3,
      activeSites: 3,
      activeWorkOrders: 3,
      currentDowntime: '8.0h',
      predictiveRiskCount: 3,
      mttrMinutes: 140,
      mtbfMinutes: 14_260,
      totalMonthlyAssetCost: 1000.3,
    });
  });

  it('#497 the kept answer of one site is not given for another', async () => {
    const answers = [await service.getMetrics(), await service.getMetrics(PUNE), await service.getMetrics(DELHI)];

    expect(answers.map(({ metrics }) => metrics.totalMonthlyAssetCost)).toEqual([1000.3, 0.3, 1000]);
  });

  it('#497 a site without assets has no figures of the others', async () => {
    const { metrics } = await service.getMetrics(EMPTY_SITE);

    expect(metrics).toMatchObject({
      totalAssets: 0,
      activeSites: 1,
      activeWorkOrders: 0,
      currentDowntime: '0m',
      predictiveRiskCount: 0,
      mttrMinutes: 0,
      totalMonthlyAssetCost: 0,
    });
  });

  it('#497 the id of a site may be written in capitals', async () => {
    const { metrics } = await service.getMetrics(PUNE.toUpperCase());

    expect(metrics.totalAssets).toBe(2);
  });

  it.each([
    { late: 1, total: 4, compliance: '75.0%' },
    { late: 1, total: 3, compliance: '66.7%' },
    { late: 0, total: 3, compliance: '100.0%' },
    { late: 2, total: 2, compliance: '0.0%' },
    { late: 0, total: 0, compliance: '-' },
  ])('#498 TC2 $late of $total late gives $compliance', async ({ late, total, compliance }) => {
    countCompletedSlaTasks.mockResolvedValue({ total, slaBreached: late });

    const { metrics } = await service.getMetrics();

    expect(metrics.slaCompliance).toBe(compliance);
  });

  it.each([
    { asked: 'the tenant', requestedSiteId: undefined },
    { asked: 'one site', requestedSiteId: PUNE },
  ])('#498 the SLA figures are those of $asked, over the last 30 days', async ({ requestedSiteId }) => {
    countSlaBreachedTasks.mockResolvedValue(2);

    const { metrics } = await service.getMetrics(requestedSiteId);

    expect(metrics.slaWarnings).toBe(2);
    expect(countSlaBreachedTasks).toHaveBeenCalledWith(TENANT_ID, requestedSiteId);
    expect(countCompletedSlaTasks).toHaveBeenCalledWith(TENANT_ID, new Date('2026-11-29T12:00:00Z'), requestedSiteId);
  });
});
