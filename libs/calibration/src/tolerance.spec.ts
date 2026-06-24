import { describe, it, expect } from 'vitest';
import {
  evaluateTolerance,
  combinedUncertainty,
  analyzeDrift,
  adjustedDueDate,
  impactedRecords,
} from './tolerance';
import {
  CalibrationIntervalType,
  CalibrationRecord,
  CalibrationResult,
  CalibrationSchedule,
} from '@aiopsxpert/domain';

const baseSchedule: CalibrationSchedule = {
  id: 's1',
  tenantId: 't',
  assetId: 'a',
  intervalType: CalibrationIntervalType.Days,
  intervalValue: 30,
  nextDueDate: new Date('2026-06-01T00:00:00Z'),
  standardReference: 'NIST 1234',
  autoCreateWorkOrder: false,
  responsibleRole: 'cal_tech',
  isActive: true,
  version: 1,
};

function record(overrides: Partial<CalibrationRecord>): CalibrationRecord {
  return {
    id: 'r' + Math.random(),
    tenantId: 't',
    assetId: 'a',
    calibratedBy: 'tech-1',
    calibratedAt: new Date('2026-05-01T00:00:00Z'),
    result: CalibrationResult.Pass,
    referenceStandard: 'NIST 1234',
    measuredValue: 100.0,
    expectedValue: 100.0,
    tolerance: 0.1,
    ...overrides,
  };
}

describe('evaluateTolerance', () => {
  it('flags an in-spec reading as inside the window', () => {
    const w = evaluateTolerance(100.02, 100.0, 0.1);
    expect(w.isOutOfTolerance).toBe(false);
    expect(w.ratio).toBeCloseTo(0.2, 1);
  });

  it('flags an out-of-spec reading as outside the window', () => {
    const w = evaluateTolerance(100.5, 100.0, 0.1);
    expect(w.isOutOfTolerance).toBe(true);
    expect(w.deviation).toBeCloseTo(0.5, 3);
  });

  it('returns Infinity ratio when tolerance is zero', () => {
    const w = evaluateTolerance(100.01, 100.0, 0);
    expect(w.ratio).toBe(Infinity);
    expect(w.isOutOfTolerance).toBe(true);
  });
});

describe('combinedUncertainty', () => {
  it('computes expanded uncertainty at k=2 by default', () => {
    // u1=0.03, u2=0.04 → uc = 0.05 → U(k=2) = 0.10
    expect(combinedUncertainty([0.03, 0.04])).toBeCloseTo(0.1, 3);
  });

  it('respects a custom coverage factor', () => {
    expect(combinedUncertainty([0.03, 0.04], 1)).toBeCloseTo(0.05, 3);
  });

  it('returns 0 for an empty list', () => {
    expect(combinedUncertainty([])).toBe(0);
  });
});

describe('analyzeDrift', () => {
  it('detects same-direction drift toward the limit', () => {
    const newer = record({
      calibratedAt: new Date('2026-05-01T00:00:00Z'),
      measuredValue: 100.05,
    });
    const older = record({
      calibratedAt: new Date('2026-04-01T00:00:00Z'),
      measuredValue: 100.02,
    });
    const result = analyzeDrift([newer, older]);
    expect(result.isTrendingOut).toBe(true);
    expect(result.drift).toBeCloseTo(0.03, 3);
    expect(result.predictedBreachAt).toBeDefined();
  });

  it('does not flag drift when readings oscillate around expected', () => {
    const newer = record({ calibratedAt: new Date('2026-05-01'), measuredValue: 99.98 });
    const older = record({ calibratedAt: new Date('2026-04-01'), measuredValue: 100.02 });
    const result = analyzeDrift([newer, older]);
    expect(result.isTrendingOut).toBe(false);
  });

  it('returns zero drift when fewer than 2 records are available', () => {
    const result = analyzeDrift([record({})]);
    expect(result.drift).toBe(0);
    expect(result.isTrendingOut).toBe(false);
  });
});

describe('adjustedDueDate', () => {
  it('halves the interval when drift is significant', () => {
    const baseNextDue = new Date('2026-07-01T00:00:00Z');
    const drift = analyzeDrift([
      record({ calibratedAt: new Date('2026-05-01'), measuredValue: 100.06 }),
      record({ calibratedAt: new Date('2026-04-01'), measuredValue: 100.0 }),
    ]);
    const adjusted = adjustedDueDate(baseSchedule, drift, baseNextDue);
    expect(adjusted.getTime()).toBeLessThan(baseNextDue.getTime());
  });

  it('keeps the original due date when drift is small', () => {
    const baseNextDue = new Date('2026-07-01T00:00:00Z');
    const drift = analyzeDrift([
      record({ calibratedAt: new Date('2026-05-01'), measuredValue: 100.001 }),
      record({ calibratedAt: new Date('2026-04-01'), measuredValue: 100.0 }),
    ]);
    const adjusted = adjustedDueDate(baseSchedule, drift, baseNextDue);
    expect(adjusted.getTime()).toBe(baseNextDue.getTime());
  });
});

describe('impactedRecords', () => {
  it('finds work orders done with a failed instrument since the last successful cal', () => {
    const failed = record({
      result: CalibrationResult.Fail,
      calibratedAt: new Date('2026-05-15'),
    });
    const priorSuccess = new Date('2026-04-01');
    const impacted = impactedRecords(
      failed,
      priorSuccess,
      [
        { workOrderId: 'wo1', at: new Date('2026-04-10'), instrumentId: 'inst-a' },
        { workOrderId: 'wo2', at: new Date('2026-05-12'), instrumentId: 'inst-a' },
        { workOrderId: 'wo3', at: new Date('2026-05-12'), instrumentId: 'inst-b' }, // different instrument
        { workOrderId: 'wo4', at: new Date('2026-03-15'), instrumentId: 'inst-a' }, // before window
      ],
      'inst-a',
    );
    expect(impacted).toHaveLength(2);
    expect(impacted.map((i) => i.workOrderId).sort()).toEqual(['wo1', 'wo2']);
  });

  it('returns an empty list when the calibration passed', () => {
    const passed = record({ result: CalibrationResult.Pass });
    expect(
      impactedRecords(passed, new Date('2026-04-01'), [{ workOrderId: 'wo1', at: new Date('2026-05-01'), instrumentId: 'inst-a' }], 'inst-a'),
    ).toEqual([]);
  });
});
