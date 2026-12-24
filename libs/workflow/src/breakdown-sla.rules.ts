/**
 * Rules for a tenant's breakdown SLA targets:
 * - a breakdown is past SLA when its response or its repair takes longer than the target for its priority;
 * - time is plain elapsed time: business calendars and pauses do not stop the clock;
 * - a priority without a target is never past SLA;
 * - an edit made against an older version of a target is refused.
 */
import { BreakdownSlaTarget, VersionConflictError, WorkOrderPriority } from '@aiopsxpert/domain';
import { addMinutes, createId } from '@aiopsxpert/utils';

/** The version of a priority that has no target yet, so its first target is saved as version 1. */
const NO_TARGET_VERSION = 0;

/**
 * The times of a breakdown work order: reported is its `createdAt`, resolved its `completedAt`.
 * A work order loaded from the database holds null for a time that has not happened yet.
 */
export interface BreakdownTimes {
  reportedAt: Date;
  startedAt?: Date | null;
  resolvedAt?: Date | null;
}

export interface BreakdownSlaEvaluation {
  responseExceeded: boolean;
  repairExceeded: boolean;
  pastSla: boolean;
}

export interface BreakdownSlaTargetChange {
  priority: WorkOrderPriority;
  responseMinutes: number;
  repairMinutes: number;
  /** The version the editor last saw; left out when they saw no target for this priority. */
  expectedVersion?: number;
}

/** Work that has not started, or not finished, is measured up to `now`. */
export function evaluateBreakdownSla(
  times: BreakdownTimes,
  target: BreakdownSlaTarget | undefined,
  now: Date
): BreakdownSlaEvaluation {
  if (!target) return { responseExceeded: false, repairExceeded: false, pastSla: false };

  const { reportedAt, startedAt, resolvedAt } = times;
  const responseExceeded = (startedAt ?? now) > addMinutes(reportedAt, target.responseMinutes);
  const repairExceeded = !!startedAt && (resolvedAt ?? now) > addMinutes(startedAt, target.repairMinutes);
  return { responseExceeded, repairExceeded, pastSla: responseExceeded || repairExceeded };
}

/**
 * Returns the targets to save: one for each change, and none for the priorities left alone.
 * `existing` must be the tenant's full list. One stale change refuses the whole set.
 */
export function reviseBreakdownSlaTargets(
  tenantId: string,
  existing: BreakdownSlaTarget[],
  changes: BreakdownSlaTargetChange[]
): BreakdownSlaTarget[] {
  return changes.map(({ priority, responseMinutes, repairMinutes, expectedVersion }) => {
    const current = existing.find((target) => target.priority === priority);
    const currentVersion = current?.version ?? NO_TARGET_VERSION;
    const seenVersion = expectedVersion ?? NO_TARGET_VERSION;
    if (seenVersion !== currentVersion) {
      throw new VersionConflictError('BreakdownSlaTarget', priority, seenVersion, currentVersion);
    }

    return { id: current?.id ?? createId(), tenantId, priority, responseMinutes, repairMinutes, version: currentVersion + 1 };
  });
}
