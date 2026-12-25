import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BreakdownAnalyticsQueryDto } from '@aiopsxpert/api-contracts';
import {
  BreakdownAnalyticsRepository,
  BreakdownFact,
  BreakdownFactQuery,
  BreakdownFilterOptions,
  BreakdownSlaTarget,
  BreakdownSlaTargetRepository,
  SiteScope,
  TenantConfig,
  TenantConfigRepository,
  TenantContext,
  ValidationError,
  WorkOrderPriority,
  WorkOrderStatus,
} from '@aiopsxpert/domain';
import { StructuredLogger } from '../../common/logger/structured-logger.service';
import { BreakdownControlCenterService } from './breakdown-control-center.service';

const TENANT_A = 'tenant-a';
const at = (time: string) => new Date(`2026-03-10T${time}Z`);
const NOW = at('10:00:00');

const HIGH_TARGET: BreakdownSlaTarget = {
  id: 'target-1',
  tenantId: TENANT_A,
  priority: WorkOrderPriority.High,
  responseMinutes: 15,
  repairMinutes: 45,
  version: 1,
};

const breakdown = (changes: Partial<BreakdownFact>): BreakdownFact => ({
  workOrderId: 'wo-1',
  siteId: 'site-a',
  priority: WorkOrderPriority.High,
  status: WorkOrderStatus.Created,
  reportedAt: at('08:00:00'),
  assets: [],
  assignments: [],
  ...changes,
});

/** The three breakdowns of the hand-worked fixture in `libs/workflow/src/breakdown-metrics.spec.ts` (#99 TC1). */
const HAND_WORKED: BreakdownFact[] = [
  breakdown({ status: WorkOrderStatus.Completed, startedAt: at('08:10:00'), resolvedAt: at('09:10:00') }),
  breakdown({
    status: WorkOrderStatus.Completed,
    reportedAt: at('08:00:30'),
    startedAt: at('08:20:00'),
    resolvedAt: at('08:50:45'),
  }),
  breakdown({ priority: WorkOrderPriority.Low, reportedAt: at('09:00:00') }),
];

const isInScope = (siteId: string, scope: SiteScope) => scope.kind === 'all' || scope.siteIds.includes(siteId);

class InMemoryBreakdownAnalyticsRepository implements BreakdownAnalyticsRepository {
  readonly tenantIdsUsed: string[] = [];
  readonly factQueries: BreakdownFactQuery[] = [];

  constructor(private readonly facts: BreakdownFact[]) {}

  async listBreakdownFacts(tenantId: string, query: BreakdownFactQuery): Promise<BreakdownFact[]> {
    this.tenantIdsUsed.push(tenantId);
    this.factQueries.push(query);
    return this.facts.filter((fact) => isInScope(fact.siteId, query.siteScope));
  }

  async listBreakdownFilterOptions(tenantId: string, siteScope: SiteScope): Promise<BreakdownFilterOptions> {
    this.tenantIdsUsed.push(tenantId);
    const sites = ['site-a', 'site-b'].filter((siteId) => isInScope(siteId, siteScope));
    const namedPerSite = (kind: string) => sites.map((siteId) => ({ id: `${kind}-${siteId}`, name: `${kind} ${siteId}` }));
    return {
      sites: sites.map((siteId) => ({ id: siteId, name: siteId })),
      assets: namedPerSite('asset'),
      assetCategories: namedPerSite('category'),
      breakdownReasons: [{ id: 'reason-1', name: 'Belt snapped' }],
      technicians: namedPerSite('technician'),
    };
  }
}

class InMemorySlaTargetRepository implements BreakdownSlaTargetRepository {
  readonly tenantIdsUsed: string[] = [];
  readonly saveAll = vi.fn();

  async listByTenant(tenantId: string): Promise<BreakdownSlaTarget[]> {
    this.tenantIdsUsed.push(tenantId);
    return [HIGH_TARGET];
  }
}

class InMemoryTenantConfigRepository implements TenantConfigRepository {
  readonly tenantIdsUsed: string[] = [];
  readonly save = vi.fn();
  readonly findAll = vi.fn();
  /** Absent means that the tenant has no configuration row. */
  timeZone?: string;

  async findByTenantId(tenantId: string): Promise<TenantConfig | null> {
    this.tenantIdsUsed.push(tenantId);
    // Only the time zone of a configuration is read here.
    return this.timeZone === undefined ? null : ({ defaultTimezone: this.timeZone } as TenantConfig);
  }
}

describe('Breakdown Control Center summary and filter options', () => {
  let breakdowns: InMemoryBreakdownAnalyticsRepository;
  let slaTargets: InMemorySlaTargetRepository;
  let tenantConfigs: InMemoryTenantConfigRepository;
  let logger: StructuredLogger;

  beforeEach(() => {
    breakdowns = new InMemoryBreakdownAnalyticsRepository(HAND_WORKED);
    slaTargets = new InMemorySlaTargetRepository();
    tenantConfigs = new InMemoryTenantConfigRepository();
    logger = new StructuredLogger();
    vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  const serviceFor = (user: { siteIds?: string[] } = {}) =>
    new BreakdownControlCenterService(
      breakdowns,
      slaTargets,
      tenantConfigs,
      () => NOW,
      TenantContext.create({ tenantId: TENANT_A, userId: 'user-1', ...user }),
      logger,
    );

  const queryOf = (changes: Partial<BreakdownAnalyticsQueryDto> = {}) => Object.assign(new BreakdownAnalyticsQueryDto(), changes);

  it('#102 TC2 the tenant always comes from the token', async () => {
    const queryNamingATenant = Object.assign(queryOf(), { tenantId: 'tenant-b' });

    await serviceFor().getSummary(queryNamingATenant);
    await serviceFor().getFilterOptions();

    expect(breakdowns.tenantIdsUsed).toEqual([TENANT_A, TENANT_A]);
    expect(slaTargets.tenantIdsUsed).toEqual([TENANT_A]);
    expect(tenantConfigs.tenantIdsUsed).toEqual([TENANT_A]);
  });

  it('#102 TC3 a user only sees their own sites', async () => {
    breakdowns = new InMemoryBreakdownAnalyticsRepository([
      breakdown({ siteId: 'site-a' }),
      breakdown({ siteId: 'site-b' }),
      breakdown({ siteId: 'site-b' }),
    ]);
    const userOfSiteA = serviceFor({ siteIds: ['site-a'] });

    const ownSites = await userOfSiteA.getSummary(queryOf());
    const otherSite = await userOfSiteA.getSummary(queryOf({ siteIds: ['site-b'] }));
    const options = await userOfSiteA.getFilterOptions();

    expect(ownSites.kpis.breakdownCount).toBe(1);
    expect(otherSite.kpis).toEqual({
      breakdownCount: 0,
      totalDowntimeMinutes: 0,
      averageDowntimeMinutes: null,
      meanTimeToRespondMinutes: null,
      meanTimeToRepairMinutes: null,
      openCount: 0,
      resolvedCount: 0,
      pastSlaCount: 0,
    });
    expect(options.sites).toEqual([{ id: 'site-a', name: 'site-a' }]);
    expect(JSON.stringify(options)).not.toContain('site-b');
    expect(await serviceFor().getSummary(queryOf({ siteIds: ['site-b'] }))).toMatchObject({ kpis: { breakdownCount: 2 } });
  });

  it('#102 TC4 a bad range is refused with an error that names the field', async () => {
    const custom = (fromDate: string, toDate: string) => serviceFor().getSummary(queryOf({ preset: 'custom', fromDate, toDate }));

    await expect(custom('2026-03-09', '2026-03-08')).rejects.toThrow(ValidationError);
    await expect(custom('2026-03-09', '2026-03-08')).rejects.toThrow('fromDate');
    await expect(custom('2025-01-01', '2026-03-08')).rejects.toThrow('fromDate');
    await expect(custom('2026-03-09', '2026-03-11')).rejects.toThrow('toDate');
  });

  it('#102 TC5 without a tenant time zone the summary uses UTC and says so', async () => {
    const { range } = await serviceFor().getSummary(queryOf());

    expect(range).toEqual({ from: '2026-03-10T00:00:00.000Z', to: '2026-03-11T00:00:00.000Z', timeZone: 'UTC' });
  });

  it("the period follows the tenant's own time zone", async () => {
    tenantConfigs.timeZone = 'Asia/Kolkata';

    const { range } = await serviceFor().getSummary(queryOf());

    expect(range).toEqual({ from: '2026-03-09T18:30:00.000Z', to: '2026-03-10T18:30:00.000Z', timeZone: 'Asia/Kolkata' });
    expect(breakdowns.factQueries).toEqual([
      { reportedFrom: new Date(range.from), reportedTo: new Date(range.to), siteScope: { kind: 'all' } },
    ]);
  });

  it('a stored time zone that does not exist is replaced by UTC and logged', async () => {
    tenantConfigs.timeZone = 'Asia/Nowhere';

    const { range } = await serviceFor().getSummary(queryOf());

    expect(range.timeZone).toBe('UTC');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Asia/Nowhere'));
  });

  it('#102 TC6 the summary passes the library result through unchanged', async () => {
    const { kpis } = await serviceFor().getSummary(queryOf());

    // The figures of #99 TC1.
    expect(kpis).toEqual({
      breakdownCount: 3,
      totalDowntimeMinutes: 70 + 50.25 + 60,
      averageDowntimeMinutes: (70 + 50.25 + 60) / 3,
      meanTimeToRespondMinutes: (10 + 19.5) / 2,
      meanTimeToRepairMinutes: (60 + 30.75) / 2,
      openCount: 1,
      resolvedCount: 2,
      pastSlaCount: 2,
    });
  });

  it('each filter of the request reaches the breakdowns', async () => {
    const matching = breakdown({
      breakdownReasonId: 'reason-1',
      assets: [{ assetId: 'asset-1', assetCategoryId: 'category-1' }],
      assignments: [{ userId: 'user-1', assignedAt: at('08:05:00') }],
    });
    const other = breakdown({ priority: WorkOrderPriority.Low, status: WorkOrderStatus.Completed });
    breakdowns = new InMemoryBreakdownAnalyticsRepository([matching, other]);
    const filters: Array<Partial<BreakdownAnalyticsQueryDto>> = [
      { assetIds: ['asset-1'] },
      { assetCategoryIds: ['category-1'] },
      { breakdownReasonIds: ['reason-1'] },
      { technicianUserIds: ['user-1'] },
      { priorities: [WorkOrderPriority.High] },
      { statuses: [WorkOrderStatus.Created] },
    ];

    for (const filter of filters) {
      const { kpis } = await serviceFor().getSummary(queryOf(filter));
      expect(kpis, JSON.stringify(filter)).toMatchObject({ breakdownCount: 1, openCount: 1 });
    }
  });

  it('the filter options carry every priority and the statuses a breakdown can be filtered by', async () => {
    const options = await serviceFor().getFilterOptions();

    expect(options.priorities).toEqual(Object.values(WorkOrderPriority));
    expect(options.statuses).toContain(WorkOrderStatus.Reopened);
    expect(options.statuses).not.toContain(WorkOrderStatus.Draft);
    expect(options.statuses).not.toContain(WorkOrderStatus.Cancelled);
  });

  it('#102 TC7 reading the summary writes nothing', async () => {
    await serviceFor().getSummary(queryOf());

    expect(slaTargets.saveAll).not.toHaveBeenCalled();
    expect(tenantConfigs.save).not.toHaveBeenCalled();
  });
});
