import { MaintenanceSchedule } from '@aiopsxpert/domain';

/**
 * AEM (Alternative Equipment Maintenance) Risk-Adjustment Engine.
 *
 * Pure function — no IO, no NestJS, no TypeORM. Applies TJC/NABH-compliant
 * risk-based PM rescheduling to an AEM-eligible medical equipment schedule.
 *
 * Rule (ANSI/AAMI EQ89:2015 / NABH AEM policy):
 *   - high_risk:    interval reduced by 25% relative to OEM baseline
 *   - medium_risk:  interval unchanged (OEM baseline)
 *   - low_risk:     interval extended by 25%
 *   - non_critical: interval extended by 50%
 *
 * Bounds:
 *   - Minimum interval: 30 days (hard floor — no schedule can be < 30 days)
 *   - Maximum interval: 730 days (hard ceiling — 2-year cap for life-support)
 *
 * Manufacturing schedules (aemEligible undefined/false) are returned unchanged.
 */

const MIN_INTERVAL_DAYS = 30;
const MAX_INTERVAL_DAYS = 730;

type AemCategory = 'high_risk' | 'medium_risk' | 'low_risk' | 'non_critical';

const MULTIPLIER: Record<AemCategory, number> = {
  high_risk: 0.75,
  medium_risk: 1.0,
  low_risk: 1.25,
  non_critical: 1.5,
};

export interface PmExecutionHistory {
  failureCount: number;
  totalExecutions: number;
  lastFailureDate?: Date;
}

/**
 * Applies AEM risk adjustment to a PM schedule's interval.
 *
 * @param schedule The base maintenance schedule (may or may not be AEM-eligible)
 * @param history  Recent execution history used to adjust the risk score
 * @returns A new schedule object with the adjusted intervalValue (original is not mutated)
 */
export function applyAemRiskAdjustment(
  schedule: MaintenanceSchedule,
  history: PmExecutionHistory,
): MaintenanceSchedule {
  if (!schedule.aemEligible || !schedule.aemCategory) {
    return schedule;
  }

  const category = schedule.aemCategory;
  const failureRate = history.totalExecutions > 0
    ? history.failureCount / history.totalExecutions
    : 0;

  const adjustedRiskScore = computeRiskScore(category, failureRate, history.lastFailureDate);
  const multiplier = computeMultiplier(adjustedRiskScore, category);
  const baseInterval = schedule.intervalValue;
  const rawAdjusted = Math.round(baseInterval * multiplier);
  const bounded = Math.min(Math.max(rawAdjusted, MIN_INTERVAL_DAYS), MAX_INTERVAL_DAYS);

  return {
    ...schedule,
    intervalValue: bounded,
    riskScore: adjustedRiskScore,
  };
}

/**
 * Classifies a maintenance schedule's risk level based on its current risk score.
 * Used to suggest category upgrades/downgrades to Clinical Engineers.
 */
export function classifyAemRisk(riskScore: number): AemCategory {
  if (riskScore >= 75) return 'high_risk';
  if (riskScore >= 50) return 'medium_risk';
  if (riskScore >= 25) return 'low_risk';
  return 'non_critical';
}

function computeRiskScore(
  baseCategory: AemCategory,
  failureRate: number,
  lastFailureDate?: Date,
): number {
  const BASE: Record<AemCategory, number> = {
    high_risk: 80,
    medium_risk: 55,
    low_risk: 30,
    non_critical: 10,
  };
  let score = BASE[baseCategory];

  // Penalise for high failure rate (each 10% failure adds 5 pts, capped at +20)
  score += Math.min(Math.round(failureRate * 50), 20);

  // Penalise for recent failure (within 90 days adds 10 pts; within 180 adds 5)
  if (lastFailureDate) {
    const daysSinceFailure = Math.floor((Date.now() - lastFailureDate.getTime()) / 86400000);
    if (daysSinceFailure <= 90) score += 10;
    else if (daysSinceFailure <= 180) score += 5;
  }

  return Math.min(score, 100);
}

function computeMultiplier(riskScore: number, baseCategory: AemCategory): number {
  const category = classifyAemRisk(riskScore);
  if (riskScore >= 90) {
    return 0.5;
  }
  return MULTIPLIER[category] ?? MULTIPLIER[baseCategory];
}
