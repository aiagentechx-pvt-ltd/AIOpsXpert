/**
 * Rules for a tenant's breakdown reasons and for recording one on a breakdown:
 * - a reason name is unique per tenant, ignoring case and surrounding spaces, active or not;
 * - an edit made against an older version of a reason is refused;
 * - only breakdown work orders carry a reason, and only an active reason of the same tenant can be recorded;
 * - every recording writes a work-order history row with the previous and the new reason.
 */
import { BreakdownReason, ValidationError, VersionConflictError, WorkOrder, WorkOrderHistory, WorkOrderType } from '@aiopsxpert/domain';
import { createId, systemClock } from '@aiopsxpert/utils';

const FIRST_VERSION = 1;

/** Work-order history event written each time a reason is recorded on a breakdown. */
export const BREAKDOWN_REASON_RECORDED = 'BreakdownReasonRecorded';

export interface NewBreakdownReason {
  tenantId: string;
  name: string;
}

export interface BreakdownReasonRevision {
  name?: string;
  isActive?: boolean;
  /** The version the editor last saw; a different current version means someone else changed the reason. */
  expectedVersion: number;
}

/**
 * Creates an active reason with a trimmed name.
 * `existing` must be the tenant's full list, inactive reasons included: names are unique per tenant ignoring case,
 * whether or not the reason can still be picked.
 */
export function createBreakdownReason(input: NewBreakdownReason, existing: BreakdownReason[]): BreakdownReason {
  const name = input.name.trim();
  assertNameUnused(name, existing);
  return { id: createId(), tenantId: input.tenantId, name, isActive: true, version: FIRST_VERSION };
}

/**
 * Renames, deactivates or reactivates a reason, refusing an edit made against an older version.
 * `existing` must be the tenant's full list; the reason's own row is ignored, so a change of case is allowed.
 */
export function reviseBreakdownReason(
  reason: BreakdownReason,
  revision: BreakdownReasonRevision,
  existing: BreakdownReason[]
): BreakdownReason {
  if (revision.expectedVersion !== reason.version) {
    throw new VersionConflictError('BreakdownReason', reason.id, revision.expectedVersion, reason.version);
  }

  const name = revision.name === undefined ? reason.name : revision.name.trim();
  assertNameUnused(name, existing.filter((other) => other.id !== reason.id));
  return { ...reason, name, isActive: revision.isActive ?? reason.isActive, version: reason.version + 1 };
}

/** Records the reason a breakdown happened, replacing any reason recorded before, and keeps the change in history. */
export function recordBreakdownReason(
  workOrder: WorkOrder,
  reason: BreakdownReason,
  byUserId: string
): { workOrder: WorkOrder; history: WorkOrderHistory } {
  if (workOrder.type !== WorkOrderType.Breakdown) {
    throw new ValidationError(`Work order ${workOrder.id} is a ${workOrder.type} work order; breakdown reasons apply only to breakdowns`);
  }
  if (reason.tenantId !== workOrder.tenantId) {
    throw new ValidationError(`Breakdown reason ${reason.id} does not belong to the tenant of work order ${workOrder.id}`);
  }
  if (!reason.isActive) {
    throw new ValidationError(`Breakdown reason "${reason.name}" is deactivated and cannot be picked`);
  }

  const history: WorkOrderHistory = {
    id: createId(),
    tenantId: workOrder.tenantId,
    workOrderId: workOrder.id,
    eventType: BREAKDOWN_REASON_RECORDED,
    fromUserId: byUserId,
    timestamp: systemClock(),
    metadata: {
      previousBreakdownReasonId: workOrder.breakdownReasonId ?? null,
      breakdownReasonId: reason.id
    }
  };

  return {
    workOrder: { ...workOrder, breakdownReasonId: reason.id, version: workOrder.version + 1 },
    history
  };
}

/** `TypeOrmBreakdownReasonRepository.nameTakenError` repeats this message for a name taken during the request; keep the two alike. */
function assertNameUnused(name: string, others: BreakdownReason[]): void {
  const clash = others.find((other) => other.name.toLowerCase() === name.toLowerCase());
  if (clash) {
    throw new ValidationError(`Breakdown reason name "${name}" is already used by "${clash.name}"`);
  }
}
