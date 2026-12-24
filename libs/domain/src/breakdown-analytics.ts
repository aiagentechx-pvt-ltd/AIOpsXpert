import { WorkOrderPriority, WorkOrderStatus } from './interfaces';

/** The sites a request may see. An empty `siteIds` means no sites, never all of them. */
export type SiteScope = { kind: 'all' } | { kind: 'only'; siteIds: string[] };

/** Days are the tenant's calendar days. `last_7_days` is today and the 6 days before it; `this_month` runs from the 1st to today. */
export type BreakdownPeriodPreset = 'today' | 'yesterday' | 'last_7_days' | 'this_month' | 'custom';

export interface BreakdownFactAsset {
  assetId: string;
  assetCategoryId: string;
}

export interface BreakdownFactAssignment {
  userId: string;
  assignedAt: Date;
}

/** What analytics needs to know about one breakdown work order. */
export interface BreakdownFact {
  workOrderId: string;
  siteId: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  /** The work order's `createdAt`, as a UTC instant. */
  reportedAt: Date;
  startedAt?: Date;
  /** The work order's `completedAt`. A reopened breakdown may still carry one, so `status` says whether it is resolved. */
  resolvedAt?: Date;
  breakdownReasonId?: string;
  assets: BreakdownFactAsset[];
  /** Every assignment on any of the breakdown's tasks, in no particular order. */
  assignments: BreakdownFactAssignment[];
}

/** Selects breakdowns by reported time: `reportedFrom` is included, `reportedTo` is not. */
export interface BreakdownFactQuery {
  reportedFrom: Date;
  reportedTo: Date;
  siteScope: SiteScope;
}

export interface NamedOption {
  id: string;
  name: string;
}

export interface BreakdownFilterOptions {
  sites: NamedOption[];
  assets: NamedOption[];
  assetCategories: NamedOption[];
  breakdownReasons: NamedOption[];
  technicians: NamedOption[];
}

export interface BreakdownAnalyticsRepository {
  /** Breakdowns of every status. Callers must leave out draft and cancelled ones: which statuses count is a business rule. */
  listBreakdownFacts(tenantId: string, query: BreakdownFactQuery): Promise<BreakdownFact[]>;
  /** The values each filter can take within the site scope, each list ordered by name. Breakdown reasons are the tenant's whole list, active or not. */
  listBreakdownFilterOptions(tenantId: string, siteScope: SiteScope): Promise<BreakdownFilterOptions>;
}
