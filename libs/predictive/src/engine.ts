import {
  SensorReading,
  TrendAnalysis,
  TrendDirection,
  AssetRiskScore,
  AssetCriticality,
  ModelReadiness,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

export class TrendDetector {
  analyze(readings: SensorReading[]): TrendAnalysis | null {
    if (readings.length < 5) return null;

    // Simple linear regression to find slope
    const n = readings.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;

    const firstTime = readings[0].timestamp.getTime();

    readings.forEach((r, i) => {
      const x = (r.timestamp.getTime() - firstTime) / 3600000; // time in hours
      const y = r.value;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    });

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

    let direction = TrendDirection.Stable;
    if (slope > 0.05) direction = TrendDirection.Increasing;
    else if (slope < -0.05) direction = TrendDirection.Decreasing;

    return {
      id: createId('trend'),
      tenantId: readings[0].tenantId,
      assetId: readings[0].assetId,
      readingType: readings[0].readingType,
      direction,
      slope,
      confidence: 0.8, // placeholder for R-squared
      periodStart: readings[0].timestamp,
      periodEnd: readings[n - 1].timestamp,
    };
  }
}

/** The estimate assumes that an asset fails when its reading has risen to this level. */
const FAILURE_LEVEL = 100;

/** Whole hours, as the database stores them. Null when the reading is not rising, because then nothing can be estimated. */
function estimateHoursUntilFailure({ direction, slope }: TrendAnalysis): number | null {
  if (direction !== TrendDirection.Increasing) return null;
  return Math.max(0, Math.round((FAILURE_LEVEL - slope) / slope));
}

export class RuleBasedPredictor {
  predict(trend: TrendAnalysis, criticality: AssetCriticality): AssetRiskScore {
    let probability = 0.1;

    // Increase probability if trend is increasing for undesirable metrics (vibration, temp)
    if (trend.direction === TrendDirection.Increasing) {
      probability = Math.min(0.9, 0.1 + trend.slope * 2);
    }

    const impactScore = (criticality.productionImpact + criticality.safetyImpact + criticality.redundancyFactor) * 10;

    return {
      // A plain uuid, never createId('<prefix>'): the asset_risk_scores table stores id as uuid.
      id: createId(),
      tenantId: trend.tenantId,
      assetId: trend.assetId,
      score: probability * 100,
      criticality: impactScore > 70 ? 'critical' : impactScore > 40 ? 'high' : 'medium',
      factors: { trendDirection: trend.direction, slope: trend.slope },
      calculatedAt: new Date(),
      probabilityOfFailure: probability,
      estimatedTimeUntilFailureHours: estimateHoursUntilFailure(trend),
      criticalityScore: impactScore,
      totalRiskScore: probability * impactScore,
      updatedAt: new Date(),
    };
  }
}

export class DataSufficiencyChecker {
  check(readings: SensorReading[], requiredPoints: number = 50): ModelReadiness {
    return {
      assetId: readings[0]?.assetId || '',
      tenantId: readings[0]?.tenantId || '',
      readingType: readings[0]?.readingType || '',
      dataPointsCount: readings.length,
      isReady: readings.length >= requiredPoints,
      requiredPoints,
    };
  }
}

export class AnomalyDetector {
  /**
   * Statistical anomaly detection using Z-score.
   * Useful as a baseline before ML models are trained.
   */
  detect(reading: number, baseline: { mean: number; stdDev: number }): any {
    if (baseline.stdDev === 0) return { isAnomaly: false, score: 0 };

    const zScore = Math.abs(reading - baseline.mean) / baseline.stdDev;
    const isAnomaly = zScore > 3; // 3 sigma rule

    // Normalize score to 0-1 range (very rough)
    const score = Math.min(1, zScore / 10);

    return {
      isAnomaly,
      score,
      expectedValue: baseline.mean,
      confidence: 0.9,
    };
  }
}
