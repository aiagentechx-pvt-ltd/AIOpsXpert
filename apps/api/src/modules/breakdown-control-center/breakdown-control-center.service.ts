import { Inject, Injectable } from '@nestjs/common';
import {
  BREAKDOWN_FILTER_STATUSES,
  BreakdownAnalyticsQueryDto,
  BreakdownFilterOptionsResponse,
  BreakdownSummaryResponse,
} from '@aiopsxpert/api-contracts';
import { resolveSiteScope } from '@aiopsxpert/auth';
import {
  BREAKDOWN_ANALYTICS_REPOSITORY,
  BREAKDOWN_SLA_TARGET_REPOSITORY,
  BreakdownAnalyticsRepository,
  BreakdownSlaTargetRepository,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  TenantContext,
  WorkOrderPriority,
} from '@aiopsxpert/domain';
import { Clock } from '@aiopsxpert/utils';
import {
  BreakdownFilters,
  classifyBreakdowns,
  filterBreakdowns,
  resolveBreakdownPeriod,
  summariseBreakdowns,
} from '@aiopsxpert/workflow';
import { StructuredLogger } from '../../common/logger/structured-logger.service';

/** Provides the server's `Clock`, so a test can fix the time. */
export const SERVER_CLOCK = 'SERVER_CLOCK';

const FALLBACK_TIME_ZONE = 'UTC';

/**
 * Reads the breakdown figures and the values their filters can take. It writes nothing.
 * The tenant and the user's sites always come from the token (TenantContext), never from the request.
 */
@Injectable()
export class BreakdownControlCenterService {
  constructor(
    @Inject(BREAKDOWN_ANALYTICS_REPOSITORY)
    private readonly breakdownRepo: BreakdownAnalyticsRepository,
    @Inject(BREAKDOWN_SLA_TARGET_REPOSITORY)
    private readonly slaTargetRepo: BreakdownSlaTargetRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(SERVER_CLOCK)
    private readonly clock: Clock,
    private readonly tenantContext: TenantContext,
    private readonly logger: StructuredLogger,
  ) {}

  /**
   * The figures for the breakdowns reported in the period, by the tenant's calendar.
   * A custom period that is not valid is a ValidationError.
   */
  async getSummary(query: BreakdownAnalyticsQueryDto): Promise<BreakdownSummaryResponse> {
    const { tenantId, siteIds } = this.tenantContext;
    // Read once: the period and the downtime of open breakdowns must use the same moment.
    const now = this.clock();
    const timeZone = await this.loadTimeZone(tenantId);
    const { reportedFrom, reportedTo } = resolveBreakdownPeriod(query, timeZone, now);

    const siteScope = resolveSiteScope(siteIds, query.siteIds ?? []);
    const facts = await this.breakdownRepo.listBreakdownFacts(tenantId, { reportedFrom, reportedTo, siteScope });
    const slaTargets = await this.slaTargetRepo.listByTenant(tenantId);
    const breakdowns = filterBreakdowns(classifyBreakdowns(facts), toFilters(query));

    return {
      range: { from: reportedFrom.toISOString(), to: reportedTo.toISOString(), timeZone },
      kpis: summariseBreakdowns(breakdowns, slaTargets, now),
    };
  }

  /** The values each filter can take, within the sites the user may see. */
  async getFilterOptions(): Promise<BreakdownFilterOptionsResponse> {
    const { tenantId, siteIds } = this.tenantContext;
    const options = await this.breakdownRepo.listBreakdownFilterOptions(tenantId, resolveSiteScope(siteIds, []));
    return { ...options, priorities: Object.values(WorkOrderPriority), statuses: BREAKDOWN_FILTER_STATUSES };
  }

  private async loadTimeZone(tenantId: string): Promise<string> {
    const config = await this.tenantConfigRepo.findByTenantId(tenantId);
    if (!config) return FALLBACK_TIME_ZONE;
    if (isTimeZone(config.defaultTimezone)) return config.defaultTimezone;

    this.logger.warn(`Tenant time zone "${config.defaultTimezone}" does not exist; breakdown figures use ${FALLBACK_TIME_ZONE}`);
    return FALLBACK_TIME_ZONE;
  }
}

function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    // The only way to ask: Intl throws a RangeError for a name it does not know.
    return false;
  }
}

function toFilters(query: BreakdownAnalyticsQueryDto): BreakdownFilters {
  return {
    assetIds: query.assetIds ?? [],
    assetCategoryIds: query.assetCategoryIds ?? [],
    breakdownReasonIds: query.breakdownReasonIds ?? [],
    technicianUserIds: query.technicianUserIds ?? [],
    priorities: query.priorities ?? [],
    statuses: query.statuses ?? [],
  };
}
