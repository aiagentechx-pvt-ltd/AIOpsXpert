import { BreakdownFact, BreakdownFactAssignment, WorkOrderPriority, WorkOrderStatus } from '@aiopsxpert/domain';

export type BreakdownState = 'open' | 'resolved';

export interface ClassifiedBreakdown extends BreakdownFact {
  state: BreakdownState;
  /** The person on the latest assignment; absent when nobody was assigned. */
  technicianUserId?: string;
}

/** What the user chose in each filter. An empty list means the filter is not set. Sites are applied when loading. */
export interface BreakdownFilters {
  assetIds: string[];
  assetCategoryIds: string[];
  breakdownReasonIds: string[];
  technicianUserIds: string[];
  priorities: WorkOrderPriority[];
  statuses: WorkOrderStatus[];
}

/** Adds the state and the technician to each breakdown, and leaves out draft and cancelled ones. */
export function classifyBreakdowns(facts: BreakdownFact[]): ClassifiedBreakdown[] {
  const classified: ClassifiedBreakdown[] = [];
  for (const fact of facts) {
    const state = stateOf(fact.status);
    if (state === 'excluded') continue;
    classified.push({ ...fact, state, technicianUserId: latestAssignee(fact.assignments) });
  }
  return classified;
}

/** Keeps the breakdowns that match every filter that is set; one matching value is enough for a filter. */
export function filterBreakdowns(breakdowns: ClassifiedBreakdown[], filters: BreakdownFilters): ClassifiedBreakdown[] {
  return breakdowns.filter(
    (breakdown) =>
      matchesFilter(filters.priorities, [breakdown.priority]) &&
      matchesFilter(filters.statuses, [breakdown.status]) &&
      matchesFilter(filters.breakdownReasonIds, [breakdown.breakdownReasonId]) &&
      matchesFilter(filters.technicianUserIds, [breakdown.technicianUserId]) &&
      matchesFilter(filters.assetIds, breakdown.assets.map((asset) => asset.assetId)) &&
      matchesFilter(filters.assetCategoryIds, breakdown.assets.map((asset) => asset.assetCategoryId)),
  );
}

function stateOf(status: WorkOrderStatus): BreakdownState | 'excluded' {
  switch (status) {
    case WorkOrderStatus.Created:
    case WorkOrderStatus.Assigned:
    case WorkOrderStatus.InProgress:
    case WorkOrderStatus.Paused:
    case WorkOrderStatus.Reopened:
      return 'open';
    case WorkOrderStatus.Completed:
    case WorkOrderStatus.Approved:
      return 'resolved';
    case WorkOrderStatus.Draft:
    case WorkOrderStatus.Cancelled:
      return 'excluded';
  }
}

function latestAssignee(assignments: BreakdownFactAssignment[]): string | undefined {
  const [latest] = [...assignments].sort(latestFirst);
  return latest?.userId;
}

// Assignments come in no particular order, so of two made at the same time the higher
// user id counts as the later one. Without that rule the technician could change between requests.
function latestFirst(a: BreakdownFactAssignment, b: BreakdownFactAssignment): number {
  const newerBy = b.assignedAt.getTime() - a.assignedAt.getTime();
  if (newerBy !== 0) return newerBy;
  return a.userId < b.userId ? 1 : -1;
}

function matchesFilter<Value>(chosenValues: Value[], breakdownValues: Array<Value | undefined>): boolean {
  if (chosenValues.length === 0) return true;
  return breakdownValues.some((value) => value !== undefined && chosenValues.includes(value));
}
