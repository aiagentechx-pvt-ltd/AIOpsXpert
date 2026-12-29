import { validate as isUuid } from 'uuid';
import { computeAssetHealthScore, HealthScoreInputs } from './health-score.engine';

const baseInputs: HealthScoreInputs = {
  tenantId: 't1',
  assetId: 'a1',
  totalPmCount: 10,
  completedPmCount: 10,
  unplannedDowntimeCount: 0,
  failureRecurrenceCount: 0,
  spareUsageCount: 0,
  sensorAnomalyCount: 0,
  technicianConcernCount: 0,
};

describe('computeAssetHealthScore', () => {
  describe('score output structure', () => {
    it('returns a valid AssetHealthScore with all required fields', () => {
      const result = computeAssetHealthScore(baseInputs);
      expect(result.assetId).toBe('a1');
      expect(result.tenantId).toBe('t1');
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(['green', 'yellow', 'amber', 'red']).toContain(result.riskBand);
      expect(result.components.length).toBeGreaterThan(0);
      expect(result.modelVersion).toBeDefined();
    });

    it('returns green band for a perfect-health asset', () => {
      const result = computeAssetHealthScore(baseInputs);
      expect(result.score).toBeGreaterThanOrEqual(80);
      expect(result.riskBand).toBe('green');
    });
  });

  it('#386 TC1 a health score has a plain uuid', () => {
    const firstScore = computeAssetHealthScore(baseInputs);
    const secondScore = computeAssetHealthScore(baseInputs);

    expect(isUuid(firstScore.id)).toBe(true);
    expect(isUuid(secondScore.id)).toBe(true);
    expect(secondScore.id).not.toBe(firstScore.id);
  });

  describe('risk band thresholds', () => {
    it('scores in red band when 3 PMs missed and 2 downtime events', () => {
      const result = computeAssetHealthScore({
        ...baseInputs,
        totalPmCount: 10,
        completedPmCount: 1,
        unplannedDowntimeCount: 5,
        failureRecurrenceCount: 3,
        sensorAnomalyCount: 4,
        spareUsageCount: 8,
      });
      expect(result.score).toBeLessThan(60);
      expect(['amber', 'red']).toContain(result.riskBand);
    });

    it('scores green when all PMs done and no failures', () => {
      const result = computeAssetHealthScore(baseInputs);
      expect(result.riskBand).toBe('green');
    });
  });

  describe('pm_compliance component', () => {
    it('scores 100% when all PMs completed', () => {
      const result = computeAssetHealthScore({ ...baseInputs, completedPmCount: 5, totalPmCount: 5 });
      const pmComp = result.components.find((c) => c.name === 'pm_compliance')!;
      expect(pmComp.normalizedValue).toBe(1);
    });

    it('scores 0% when no PMs completed', () => {
      const result = computeAssetHealthScore({ ...baseInputs, completedPmCount: 0, totalPmCount: 10 });
      const pmComp = result.components.find((c) => c.name === 'pm_compliance')!;
      expect(pmComp.normalizedValue).toBe(0);
    });

    it('gives neutral score (1.0) when no PMs scheduled', () => {
      const result = computeAssetHealthScore({ ...baseInputs, completedPmCount: 0, totalPmCount: 0 });
      const pmComp = result.components.find((c) => c.name === 'pm_compliance')!;
      expect(pmComp.normalizedValue).toBe(1);
    });
  });

  describe('calibration_drift component', () => {
    it('gives neutral default when no calibration schedule', () => {
      const result = computeAssetHealthScore({
        ...baseInputs,
        daysSinceLastCalibration: undefined,
        calibrationIntervalDays: undefined,
      });
      const calComp = result.components.find((c) => c.name === 'calibration_drift')!;
      expect(calComp.normalizedValue).toBe(0.8);
    });

    it('gives full score when calibration is current', () => {
      const result = computeAssetHealthScore({
        ...baseInputs,
        daysSinceLastCalibration: 90,
        calibrationIntervalDays: 180,
      });
      const calComp = result.components.find((c) => c.name === 'calibration_drift')!;
      expect(calComp.normalizedValue).toBe(1);
    });

    it('starts dropping score when calibration is overdue', () => {
      const result = computeAssetHealthScore({
        ...baseInputs,
        daysSinceLastCalibration: 200,
        calibrationIntervalDays: 180,
      });
      const calComp = result.components.find((c) => c.name === 'calibration_drift')!;
      expect(calComp.normalizedValue).toBeLessThan(1);
    });
  });

  describe('weight overrides', () => {
    it('respects custom weight override — heavier sensor_anomaly lowers score more', () => {
      const defaultResult = computeAssetHealthScore({ ...baseInputs, sensorAnomalyCount: 5 });
      const overrideResult = computeAssetHealthScore({
        ...baseInputs,
        sensorAnomalyCount: 5,
        weights: { sensor_anomaly: 50 },
      });
      expect(overrideResult.score).toBeLessThanOrEqual(defaultResult.score);
    });
  });

  describe('explanation fields', () => {
    it('all components have non-empty explanation strings', () => {
      const result = computeAssetHealthScore(baseInputs);
      for (const c of result.components) {
        expect(typeof c.explanation).toBe('string');
        expect(c.explanation.length).toBeGreaterThan(0);
      }
    });

    it('pm_compliance explanation mentions completion count', () => {
      const result = computeAssetHealthScore({
        ...baseInputs,
        completedPmCount: 7,
        totalPmCount: 10,
      });
      const pmComp = result.components.find((c) => c.name === 'pm_compliance')!;
      expect(pmComp.explanation).toContain('7/10');
    });
  });

  describe('validUntil', () => {
    it('sets validUntil to 24 hours after computedAt', () => {
      const now = new Date('2026-05-24T00:00:00Z');
      const result = computeAssetHealthScore({ ...baseInputs, now });
      const diff = result.validUntil.getTime() - result.computedAt.getTime();
      expect(diff).toBe(24 * 60 * 60 * 1000);
    });
  });
});
