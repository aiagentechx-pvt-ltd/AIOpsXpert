import { AssetCriticality, TrendAnalysis, TrendDirection } from '@aiopsxpert/domain';
import { validate as isUuid } from 'uuid';
import { describe, expect, it } from 'vitest';
import { RuleBasedPredictor } from './engine';

const criticality: AssetCriticality = { productionImpact: 4, safetyImpact: 3, redundancyFactor: 2 };

function trendOf(direction: TrendDirection, slope: number): TrendAnalysis {
  return {
    id: 'trend-1',
    tenantId: 'tenant-a',
    assetId: 'asset-1',
    readingType: 'vibration',
    direction,
    slope,
    confidence: 0.8,
    periodStart: new Date('2026-12-01T00:00:00Z'),
    periodEnd: new Date('2026-12-08T00:00:00Z'),
  };
}

describe('RuleBasedPredictor', () => {
  it('#473 the id of a score is a plain uuid', () => {
    const risk = new RuleBasedPredictor().predict(trendOf(TrendDirection.Increasing, 0.3), criticality);

    expect(isUuid(risk.id)).toBe(true);
  });

  it.each([
    { slope: 0.3, hours: 332 },
    { slope: 150, hours: 0 },
    { slope: 300, hours: 0 },
  ])('#473 TC2 a slope of $slope gives $hours hours', ({ slope, hours }) => {
    const risk = new RuleBasedPredictor().predict(trendOf(TrendDirection.Increasing, slope), criticality);

    expect(risk.estimatedTimeUntilFailureHours).toBe(hours);
  });

  it.each([
    // A slope just above 0 still counts as stable.
    { direction: TrendDirection.Stable, slope: 0.03 },
    { direction: TrendDirection.Decreasing, slope: -0.3 },
  ])('#473 TC3 a $direction trend has no estimate', ({ direction, slope }) => {
    const risk = new RuleBasedPredictor().predict(trendOf(direction, slope), criticality);

    expect(risk.estimatedTimeUntilFailureHours).toBeNull();
  });
});
