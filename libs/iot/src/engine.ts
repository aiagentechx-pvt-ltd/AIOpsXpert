import { SensorReading, ConditionThreshold, AssetHealthScore, ConditionOperator, AssetCriticality } from '@aiopsxpert/domain';
import { createId, Clock, systemClock } from '@aiopsxpert/utils';

export class MqttIngestHandler {
  constructor(private readonly clock: Clock = systemClock) {}

  parse(payload: any, tenantId: string): SensorReading[] {
    // Basic parser for Sparkplug B or custom JSON
    const readings: SensorReading[] = [];

    // Simulate generic JSON array parsing
    if (Array.isArray(payload?.metrics)) {
      for (const metric of payload.metrics) {
        readings.push({
          // Ids are plain uuids, never createId('<prefix>'): the sensor_readings table stores id as uuid.
          id: createId(),
          tenantId,
          deviceId: payload.deviceId,
          assetId: payload.assetId,
          readingType: metric.name,
          value: Number(metric.value),
          unit: metric.unit || '',
          timestamp: metric.timestamp ? new Date(metric.timestamp) : this.clock(),
          quality: metric.quality || 'good',
          idempotencyKey: payload.seq ? `${payload.deviceId}:${payload.seq}:${metric.name}` : undefined,
          eventVersion: '1.0',
        });
      }
    }

    return readings;
  }
}

export class ThresholdEvaluator {
  evaluate(
    reading: SensorReading,
    thresholds: ConditionThreshold[],
  ): { threshold: ConditionThreshold; isBreached: boolean; severity: string } | null {
    const applicable = thresholds.filter((t) => t.readingType === reading.readingType);

    for (const threshold of applicable) {
      if (this.checkCondition(reading.value, threshold.criticalValue, threshold.operator)) {
        return { threshold, isBreached: true, severity: 'critical' };
      }
      if (this.checkCondition(reading.value, threshold.warningValue, threshold.operator)) {
        return { threshold, isBreached: true, severity: 'warning' };
      }
    }
    return null;
  }

  private checkCondition(value: number, limit: number, operator: ConditionOperator): boolean {
    switch (operator) {
      case ConditionOperator.GreaterThan:
        return value > limit;
      case ConditionOperator.LessThan:
        return value < limit;
      case ConditionOperator.Equal:
        return value === limit;
      case ConditionOperator.GreaterThanOrEqual:
        return value >= limit;
      case ConditionOperator.LessThanOrEqual:
        return value <= limit;
      default:
        return false;
    }
  }
}

export class ConditionAutomationEngine {
  // Evaluates compound conditions, e.g. sustained duration
  evaluateSustainedDuration(readings: SensorReading[], threshold: ConditionThreshold): boolean {
    if (readings.length === 0) return false;

    // Check if ALL recent readings within the duration breach the threshold
    const limitDate = new Date(readings[readings.length - 1].timestamp.getTime() - threshold.sustainedDurationMinutes * 60000);
    const relevantReadings = readings.filter((r) => r.timestamp >= limitDate);

    if (relevantReadings.length === 0) return false;

    // We assume readings are sorted by timestamp asc
    const evaluator = new ThresholdEvaluator();
    for (const reading of relevantReadings) {
      const breach = evaluator.evaluate(reading, [threshold]);
      if (!breach || !breach.isBreached) {
        return false; // Condition broken
      }
    }

    // Also verify that the first relevant reading is actually older than the sustained duration window
    // to ensure we have continuous data spanning the full duration
    const firstRelevant = relevantReadings[0];
    if (firstRelevant.timestamp > limitDate) {
      return false; // Hasn't been sustained long enough yet
    }

    return true;
  }
}

export class HealthScoreCalculator {
  calculate(readings: SensorReading[], thresholds: ConditionThreshold[]): AssetHealthScore {
    // Base score is 100
    let overallScore = 100;
    const componentScores: Record<string, number> = {};

    const latestByType = new Map<string, SensorReading>();
    for (const reading of readings) {
      const current = latestByType.get(reading.readingType);
      if (!current || reading.timestamp > current.timestamp) {
        latestByType.set(reading.readingType, reading);
      }
    }

    const evaluator = new ThresholdEvaluator();

    for (const [type, reading] of latestByType.entries()) {
      componentScores[type] = 100;
      const applicableThresholds = thresholds.filter((t) => t.readingType === type);

      const breach = evaluator.evaluate(reading, applicableThresholds);
      if (breach) {
        if (breach.severity === 'critical') {
          componentScores[type] = 0;
          overallScore -= 50; // Heavy penalty
        } else if (breach.severity === 'warning') {
          componentScores[type] = 50;
          overallScore -= 20; // Moderate penalty
        }
      }
    }

    const mappedComponents: any[] = [];
    for (const [key, val] of Object.entries(componentScores)) {
      mappedComponents.push({
        name: key as any,
        weight: 1,
        normalizedValue: val,
        rawValue: val,
        explanation: 'Calculated from thresholds',
      });
    }
    const finalScore = Math.max(0, overallScore);
    const riskBand = finalScore >= 80 ? 'green' : finalScore >= 60 ? 'yellow' : finalScore >= 40 ? 'amber' : 'red';

    return {
      // Ids are plain uuids, never createId('<prefix>'): the asset_health_scores table stores id as uuid.
      id: createId(),
      tenantId: readings[0]?.tenantId || '',
      assetId: readings[0]?.assetId || '',
      score: finalScore,
      riskBand: riskBand as any,
      components: mappedComponents,
      computedAt: new Date(),
      validUntil: new Date(Date.now() + 86400000),
      modelVersion: '1.0',
    };
  }
}

export class RiskCalculator {
  calculateRisk(failureProbability: number, criticality: AssetCriticality): number {
    // Normalize probability to 0-1
    const p = Math.max(0, Math.min(1, failureProbability));

    // Criticality formula: (production + safety + redundancy) * 10
    // Max 15 * 10 = 150 points for impact
    const impactScore = (criticality.productionImpact + criticality.safetyImpact + criticality.redundancyFactor) * 10;

    return p * impactScore;
  }
}

export class SensorHeartbeatMonitor {
  constructor(private readonly clock: Clock = systemClock) {}

  getDeadSensors(devices: { id: string; lastHeartbeat?: Date }[], timeoutMinutes: number): string[] {
    const now = this.clock().getTime();
    const deadIds: string[] = [];
    const timeoutMs = timeoutMinutes * 60000;

    for (const device of devices) {
      if (!device.lastHeartbeat || now - device.lastHeartbeat.getTime() > timeoutMs) {
        deadIds.push(device.id);
      }
    }
    return deadIds;
  }
}
