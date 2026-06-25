import { CalibrationRecord, CalibrationResult, CalibrationSchedule } from '@aiopsxpert/domain';

/**
 * Tolerance & drift utilities for calibration management.
 *
 * Why this exists: the simple "deviation > tolerance" check that already lived in
 * libs/calibration is sufficient for pass/fail but misses everything regulators look
 * at on an ISO 17025 audit — measurement uncertainty, drift across consecutive
 * calibrations, and trend prediction for the next due date.
 *
 * These helpers stay pure (no IO, no Nest) so they can be unit-tested cheaply.
 */

export interface ToleranceWindow {
  /** Lower acceptance limit (expected − tolerance). */
  lower: number;
  /** Upper acceptance limit (expected + tolerance). */
  upper: number;
  /** Absolute deviation observed at this calibration. */
  deviation: number;
  /** Deviation as a fraction of the tolerance. <1 in spec, =1 right at the limit. */
  ratio: number;
  /** True when the measurement falls outside [lower, upper]. */
  isOutOfTolerance: boolean;
}

/**
 * Builds an explicit window from expected ± tolerance and computes how far the
 * measured value sits inside (or outside) it.
 */
export function evaluateTolerance(
  measured: number,
  expected: number,
  tolerance: number,
): ToleranceWindow {
  const lower = expected - tolerance;
  const upper = expected + tolerance;
  const deviation = Math.abs(measured - expected);
  const ratio = tolerance === 0 ? Infinity : deviation / tolerance;
  return {
    lower,
    upper,
    deviation,
    ratio,
    isOutOfTolerance: measured < lower || measured > upper,
  };
}

/**
 * Combined measurement uncertainty per JCGM 100 (GUM): the root-sum-of-squares of
 * independent uncertainty contributions. Used on the certificate as the U(k=2) line.
 *
 *   U = k * sqrt(u1^2 + u2^2 + …)
 *
 * `k` defaults to 2 (≈95% confidence interval, the ISO 17025 norm).
 */
export function combinedUncertainty(components: number[], k = 2): number {
  if (components.length === 0) return 0;
  const sumOfSquares = components.reduce((sum, u) => sum + u * u, 0);
  return Number((k * Math.sqrt(sumOfSquares)).toFixed(6));
}

export interface DriftAnalysis {
  /** Direction of drift between the two most recent records (signed). */
  drift: number;
  /** Drift as a fraction of the tolerance. */
  driftRatio: number;
  /** True when consecutive records trend toward the limit in the same direction. */
  isTrendingOut: boolean;
  /** Predicted ISO date when, extrapolating linearly, the next reading will breach. */
  predictedBreachAt?: string;
}

/**
 * Looks at the last N records (ordered newest first) and decides whether the
 * instrument is drifting toward an out-of-tolerance state. Used to pre-empt PM
 * scheduling: even an in-spec instrument that's drifting in one direction should
 * be flagged so the calibration interval can be tightened.
 */
export function analyzeDrift(records: CalibrationRecord[]): DriftAnalysis {
  const usable = records.filter(
    (r) => r.measuredValue !== undefined && r.expectedValue !== undefined && r.tolerance !== undefined,
  );
  if (usable.length < 2) {
    return { drift: 0, driftRatio: 0, isTrendingOut: false };
  }
  const ordered = [...usable].sort((a, b) => b.calibratedAt.getTime() - a.calibratedAt.getTime());
  const latest = ordered[0];
  const previous = ordered[1];

  const tolerance = (latest.tolerance ?? previous.tolerance ?? 1) || 1;
  const drift = (latest.measuredValue! - latest.expectedValue!) - (previous.measuredValue! - previous.expectedValue!);
  const driftRatio = Math.abs(drift) / tolerance;

  const latestDev = Math.abs(latest.measuredValue! - latest.expectedValue!);
  const prevDev = Math.abs(previous.measuredValue! - previous.expectedValue!);
  const isTrendingOut = latestDev > prevDev && driftRatio > 0.1;

  let predictedBreachAt: string | undefined;
  if (isTrendingOut && drift !== 0) {
    // Linear extrapolation: how many more cycles until |deviation| exceeds tolerance?
    const currentDeviation = Math.abs(latest.measuredValue! - latest.expectedValue!);
    const remainingHeadroom = tolerance - currentDeviation;
    if (remainingHeadroom > 0) {
      const cyclesToBreach = remainingHeadroom / Math.abs(drift);
      const periodMs = latest.calibratedAt.getTime() - previous.calibratedAt.getTime();
      if (periodMs > 0 && Number.isFinite(cyclesToBreach)) {
        const predicted = new Date(latest.calibratedAt.getTime() + cyclesToBreach * periodMs);
        predictedBreachAt = predicted.toISOString();
      }
    }
  }

  return {
    drift: Number(drift.toFixed(6)),
    driftRatio: Number(driftRatio.toFixed(4)),
    isTrendingOut,
    predictedBreachAt,
  };
}

/**
 * Adjusted next-due date for an instrument that's drifting toward its limit.
 *
 * When `driftRatio` exceeds the recommended threshold (default 0.5 of tolerance),
 * we recommend halving the interval. This is the calibration-management equivalent
 * of the "lifetime-based PM" feature in libs/preventive-maintenance.
 */
export function adjustedDueDate(
  schedule: CalibrationSchedule,
  drift: DriftAnalysis,
  baseNextDue: Date,
  shortenIfDriftRatio = 0.5,
): Date {
  if (!drift.isTrendingOut || drift.driftRatio < shortenIfDriftRatio) {
    return baseNextDue;
  }
  const halfIntervalMs = (baseNextDue.getTime() - schedule.nextDueDate.getTime()) / 2;
  return new Date(schedule.nextDueDate.getTime() + halfIntervalMs);
}

/**
 * An instrument that fails calibration invalidates every recent measurement made with it.
 * This builds the list of work orders + records that need re-doing.
 *
 * Anything done with the instrument BETWEEN the previous successful calibration and
 * the failing one is suspect.
 */
export interface ImpactedReference {
  workOrderId?: string;
  recordId?: string;
  reason: 'measurement_with_failed_instrument';
}

export function impactedRecords(
  failedRecord: CalibrationRecord,
  priorSuccessAt: Date | undefined,
  candidates: Array<{ workOrderId?: string; recordId?: string; at: Date; instrumentId?: string }>,
  failedInstrumentId: string,
): ImpactedReference[] {
  if (failedRecord.result !== CalibrationResult.Fail) return [];
  const windowStart = priorSuccessAt ?? new Date(0);
  const windowEnd = failedRecord.calibratedAt;

  return candidates
    .filter((c) => c.instrumentId === failedInstrumentId)
    .filter((c) => c.at >= windowStart && c.at <= windowEnd)
    .map((c) => ({ workOrderId: c.workOrderId, recordId: c.recordId, reason: 'measurement_with_failed_instrument' as const }));
}
