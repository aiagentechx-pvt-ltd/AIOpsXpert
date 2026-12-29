/**
 * Asset Health Score Engine — pure function, no NestJS / TypeORM.
 *
 * Computes a 0–100 health score from named, weighted components. Each component
 * is explicitly named and its normalised 0–1 value is explained in plain English.
 * This ensures the score is NEVER an opaque ML black box — every point deducted
 * has a human-readable reason visible in the approval inbox and the asset detail page.
 *
 * Risk bands: green ≥80 | yellow ≥60 | amber ≥40 | red <40
 */

import type {
  AssetHealthScore,
  AssetHealthComponent,
  HealthRiskBand,
  HealthComponentName,
  HealthScoreWeights,
} from '@aiopsxpert/domain';
import {
  DEFAULT_HEALTH_WEIGHTS,
  HEALTH_SCORE_MODEL_VERSION,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

export interface HealthScoreInputs {
  tenantId: string;
  assetId: string;
  now?: Date;
  windowDays?: number;

  /** PM execution logs in the window (already filtered to this asset). */
  totalPmCount: number;
  completedPmCount: number;

  /** Unplanned downtime events in the window. */
  unplannedDowntimeCount: number;

  /** WOs on this asset closed then re-opened within 30 days (failure recurrence). */
  failureRecurrenceCount: number;

  /** Days since last calibration. Undefined if never calibrated. */
  daysSinceLastCalibration?: number;
  /** Expected calibration interval in days (from schedule). */
  calibrationIntervalDays?: number;

  /** Corrective spare part usages in the window. */
  spareUsageCount: number;

  /** Anomaly/predictive risk events detected in the window. */
  sensorAnomalyCount: number;

  /** Technician concern notes (Phase 8 — pass 0 until AssetNote is live). */
  technicianConcernCount?: number;

  /** Per-tenant weight overrides (defaults applied for missing keys). */
  weights?: Partial<Record<HealthComponentName, number>>;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function band(score: number): HealthRiskBand {
  if (score >= 80) return 'green';
  if (score >= 60) return 'yellow';
  if (score >= 40) return 'amber';
  return 'red';
}

function pmComplianceComponent(
  completed: number,
  total: number,
  weight: number,
): AssetHealthComponent {
  const normalizedValue = total === 0 ? 1 : clamp01(completed / total);
  return {
    name: 'pm_compliance',
    weight,
    normalizedValue,
    rawValue: total === 0 ? 100 : Math.round((completed / total) * 100),
    explanation:
      total === 0
        ? 'No preventive maintenance scheduled — no data to penalise'
        : `${completed}/${total} PMs completed (${Math.round((completed / total) * 100)}%)`,
  };
}

function downtimeFrequencyComponent(
  count: number,
  weight: number,
): AssetHealthComponent {
  const normalizedValue = clamp01(1 - count / 10); // 10+ events = 0
  return {
    name: 'downtime_frequency',
    weight,
    normalizedValue,
    rawValue: count,
    explanation:
      count === 0
        ? 'No unplanned downtime events in the window'
        : `${count} unplanned downtime event${count === 1 ? '' : 's'} in the analysis window`,
  };
}

function failureRecurrenceComponent(
  count: number,
  weight: number,
): AssetHealthComponent {
  const normalizedValue = clamp01(1 - count / 5); // 5+ recurrences = 0
  return {
    name: 'failure_recurrence',
    weight,
    normalizedValue,
    rawValue: count,
    explanation:
      count === 0
        ? 'No recurring failures detected'
        : `${count} work order${count === 1 ? '' : 's'} re-opened within 30 days of close — pattern of recurring failure`,
  };
}

function calibrationDriftComponent(
  daysSinceLast: number | undefined,
  intervalDays: number | undefined,
  weight: number,
): AssetHealthComponent {
  if (daysSinceLast === undefined || intervalDays === undefined || intervalDays === 0) {
    return {
      name: 'calibration_drift',
      weight,
      normalizedValue: 0.8, // neutral-good default — no calibration schedule = not penalised heavily
      rawValue: -1,
      explanation: 'No calibration schedule — drift not evaluated',
    };
  }
  const overdueRatio = daysSinceLast / intervalDays;
  const normalizedValue = clamp01(1 - Math.max(0, overdueRatio - 1)); // starts dropping once overdue
  return {
    name: 'calibration_drift',
    weight,
    normalizedValue,
    rawValue: daysSinceLast,
    explanation:
      overdueRatio <= 1
        ? `Calibration current — last done ${daysSinceLast} days ago (interval: ${intervalDays} days)`
        : `Calibration overdue by ${Math.round(daysSinceLast - intervalDays)} days`,
  };
}

function spareUsageComponent(count: number, weight: number): AssetHealthComponent {
  const normalizedValue = clamp01(1 - count / 20); // 20+ corrective spare usages = 0
  return {
    name: 'spare_usage',
    weight,
    normalizedValue,
    rawValue: count,
    explanation:
      count === 0
        ? 'No corrective spare part usage in the window'
        : `${count} corrective spare part replacement${count === 1 ? '' : 's'} — signals wear`,
  };
}

function sensorAnomalyComponent(count: number, weight: number): AssetHealthComponent {
  const normalizedValue = clamp01(1 - count / 10); // 10+ anomalies = 0
  return {
    name: 'sensor_anomaly',
    weight,
    normalizedValue,
    rawValue: count,
    explanation:
      count === 0
        ? 'No sensor anomalies detected'
        : `${count} sensor anomaly event${count === 1 ? '' : 's'} detected by predictive engine`,
  };
}

function technicianConcernComponent(count: number, weight: number): AssetHealthComponent {
  const normalizedValue = clamp01(1 - count / 5);
  return {
    name: 'technician_concern',
    weight,
    normalizedValue,
    rawValue: count,
    explanation:
      count === 0
        ? 'No technician concern notes'
        : `${count} technician concern note${count === 1 ? '' : 's'} flagged`,
  };
}

export function computeAssetHealthScore(inputs: HealthScoreInputs): AssetHealthScore {
  const now = inputs.now ?? new Date();
  const effectiveWeights: Record<HealthComponentName, number> = {
    ...DEFAULT_HEALTH_WEIGHTS,
    ...inputs.weights,
  };

  const components: AssetHealthComponent[] = [
    pmComplianceComponent(inputs.completedPmCount, inputs.totalPmCount, effectiveWeights.pm_compliance),
    downtimeFrequencyComponent(inputs.unplannedDowntimeCount, effectiveWeights.downtime_frequency),
    failureRecurrenceComponent(inputs.failureRecurrenceCount, effectiveWeights.failure_recurrence),
    calibrationDriftComponent(
      inputs.daysSinceLastCalibration,
      inputs.calibrationIntervalDays,
      effectiveWeights.calibration_drift,
    ),
    spareUsageComponent(inputs.spareUsageCount, effectiveWeights.spare_usage),
    sensorAnomalyComponent(inputs.sensorAnomalyCount, effectiveWeights.sensor_anomaly),
    technicianConcernComponent(inputs.technicianConcernCount ?? 0, effectiveWeights.technician_concern),
  ].filter((c) => c.weight > 0);

  const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
  const rawScore =
    totalWeight > 0
      ? components.reduce((sum, c) => sum + c.normalizedValue * c.weight, 0) / totalWeight
      : 1;

  const score = Math.round(rawScore * 100);

  return {
    // Ids are plain uuids, never createId('<prefix>'): the asset_health_scores table stores id as uuid.
    id: createId(),
    tenantId: inputs.tenantId,
    assetId: inputs.assetId,
    score,
    riskBand: band(score),
    components,
    computedAt: now,
    validUntil: new Date(now.getTime() + 24 * 60 * 60 * 1000), // valid for 24 hours
    modelVersion: HEALTH_SCORE_MODEL_VERSION,
  };
}
