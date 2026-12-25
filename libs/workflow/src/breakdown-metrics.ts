import { BreakdownSlaTarget } from '@aiopsxpert/domain';
import { ClassifiedBreakdown } from './breakdown-filters';
import { evaluateBreakdownSla } from './breakdown-sla.rules';

const MS_PER_MINUTE = 60_000;

/** Minutes are not rounded. An average or mean is null when no breakdown counts towards it. */
export interface BreakdownKpis {
  breakdownCount: number;
  /**
   * Downtime runs from reported to resolved, or to `now` while the breakdown is open. A resolved one
   * without a completion time also runs to `now`, because no other end time is known.
   */
  totalDowntimeMinutes: number;
  averageDowntimeMinutes: number | null;
  /** From reported to started. */
  meanTimeToRespondMinutes: number | null;
  /** From started to resolved. */
  meanTimeToRepairMinutes: number | null;
  openCount: number;
  resolvedCount: number;
  pastSlaCount: number;
}

/** `slaTargets` must be the tenant's full list; a priority without a target is never past SLA. */
export function summariseBreakdowns(
  breakdowns: ClassifiedBreakdown[],
  slaTargets: BreakdownSlaTarget[],
  now: Date,
): BreakdownKpis {
  const downtimesMs: number[] = [];
  const responseTimesMs: number[] = [];
  const repairTimesMs: number[] = [];
  let resolvedCount = 0;
  let pastSlaCount = 0;

  for (const breakdown of breakdowns) {
    const { reportedAt, startedAt } = breakdown;
    const resolvedAt = resolvedTime(breakdown);
    const downtimeEnd = resolvedAt ?? now;

    downtimesMs.push(elapsedMs(reportedAt, downtimeEnd));
    if (startedAt) responseTimesMs.push(elapsedMs(reportedAt, startedAt));
    if (startedAt && resolvedAt) repairTimesMs.push(elapsedMs(startedAt, resolvedAt));
    if (breakdown.state === 'resolved') resolvedCount += 1;

    const target = slaTargets.find(({ priority }) => priority === breakdown.priority);
    // The clock stops at the resolution, so work resolved without a recorded start does not become past SLA later.
    if (evaluateBreakdownSla({ reportedAt, startedAt, resolvedAt }, target, downtimeEnd).pastSla) pastSlaCount += 1;
  }

  return {
    breakdownCount: breakdowns.length,
    totalDowntimeMinutes: sum(downtimesMs) / MS_PER_MINUTE,
    averageDowntimeMinutes: averageMinutes(downtimesMs),
    meanTimeToRespondMinutes: averageMinutes(responseTimesMs),
    meanTimeToRepairMinutes: averageMinutes(repairTimesMs),
    openCount: breakdowns.length - resolvedCount,
    resolvedCount,
    pastSlaCount,
  };
}

/** A reopened breakdown may still carry its old completion time, so only a resolved one has a resolved time. */
function resolvedTime({ state, resolvedAt }: ClassifiedBreakdown): Date | undefined {
  return state === 'resolved' ? resolvedAt : undefined;
}

// Not `minutesBetween`: it rounds to whole minutes, and these figures must stay exact.
function elapsedMs(from: Date, to: Date): number {
  return to.getTime() - from.getTime();
}

function averageMinutes(durationsMs: number[]): number | null {
  if (durationsMs.length === 0) return null;
  return sum(durationsMs) / durationsMs.length / MS_PER_MINUTE;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
