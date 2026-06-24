import { computeAssetReliability, AssetReliabilityInputs } from './reliability.engine';

const HOUR_MS = 3_600_000;

function hoursAgo(h: number): Date {
  return new Date(Date.now() - h * HOUR_MS);
}

const emptyInputs: AssetReliabilityInputs = {
  windowDays: 30,
  downtimeEvents: [],
  correctiveWorkOrders: [],
  spareUsages: [],
};

describe('computeAssetReliability', () => {
  it('returns full uptime and null KPIs when there is no failure data', () => {
    const result = computeAssetReliability(emptyInputs);
    expect(result.uptime).toBe(1);
    expect(result.mttr).toBeNull();
    expect(result.mtbf).toBeNull();
    expect(result.failureRecurrenceRate).toBe(0);
    expect(result.lifecycleCost).toBe(0);
    expect(result.windowHours).toBe(30 * 24);
    expect(result.unplannedDowntimeHours).toBe(0);
  });

  describe('uptime', () => {
    it('reduces uptime by unplanned downtime hours', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        windowDays: 10,
        downtimeEvents: [
          { startedAt: hoursAgo(48), endedAt: hoursAgo(24), isPlanned: false },
        ],
      };
      const result = computeAssetReliability(inputs);
      expect(result.unplannedDowntimeHours).toBeCloseTo(24, 0);
      const windowHours = 10 * 24;
      expect(result.uptime).toBeCloseTo((windowHours - 24) / windowHours, 5);
    });

    it('ignores planned downtime for uptime calculation', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        downtimeEvents: [
          { startedAt: hoursAgo(48), endedAt: hoursAgo(24), isPlanned: true },
        ],
      };
      const result = computeAssetReliability(inputs);
      expect(result.uptime).toBe(1);
      expect(result.unplannedDowntimeHours).toBe(0);
    });

    it('clamps uptime to 1 when unplanned downtime is zero', () => {
      const result = computeAssetReliability(emptyInputs);
      expect(result.uptime).toBeLessThanOrEqual(1);
      expect(result.uptime).toBeGreaterThanOrEqual(0);
    });
  });

  describe('mttr', () => {
    it('computes mean time to repair correctly', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        correctiveWorkOrders: [
          { createdAt: hoursAgo(10), closedAt: hoursAgo(6), isClosed: true, recurredWithin30Days: false },
          { createdAt: hoursAgo(30), closedAt: hoursAgo(24), isClosed: true, recurredWithin30Days: false },
        ],
      };
      const result = computeAssetReliability(inputs);
      expect(result.mttr).toBeCloseTo(6, 0);
    });

    it('returns null when no corrective WOs are closed', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        correctiveWorkOrders: [
          { createdAt: hoursAgo(10), isClosed: false, recurredWithin30Days: false },
        ],
      };
      const result = computeAssetReliability(inputs);
      expect(result.mttr).toBeNull();
    });
  });

  describe('mtbf', () => {
    it('returns null with fewer than 2 failures', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        correctiveWorkOrders: [
          { createdAt: hoursAgo(10), closedAt: hoursAgo(8), isClosed: true, recurredWithin30Days: false },
        ],
      };
      expect(computeAssetReliability(inputs).mtbf).toBeNull();
    });

    it('computes MTBF = (windowHours - downtimeHours) / failureCount', () => {
      const inputs: AssetReliabilityInputs = {
        windowDays: 10,
        downtimeEvents: [
          { startedAt: hoursAgo(48), endedAt: hoursAgo(24), isPlanned: false },
        ],
        correctiveWorkOrders: [
          { createdAt: hoursAgo(100), closedAt: hoursAgo(96), isClosed: true, recurredWithin30Days: false },
          { createdAt: hoursAgo(50), closedAt: hoursAgo(46), isClosed: true, recurredWithin30Days: false },
        ],
        spareUsages: [],
      };
      const result = computeAssetReliability(inputs);
      const expected = (10 * 24 - 24) / 2;
      expect(result.mtbf).toBeCloseTo(expected, 0);
    });
  });

  describe('failureRecurrenceRate', () => {
    it('returns 0 when no WOs recur within 30 days', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        correctiveWorkOrders: [
          { createdAt: hoursAgo(100), closedAt: hoursAgo(96), isClosed: true, recurredWithin30Days: false },
          { createdAt: hoursAgo(50), closedAt: hoursAgo(46), isClosed: true, recurredWithin30Days: false },
        ],
      };
      expect(computeAssetReliability(inputs).failureRecurrenceRate).toBe(0);
    });

    it('returns correct rate when some WOs recur', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        correctiveWorkOrders: [
          { createdAt: hoursAgo(100), closedAt: hoursAgo(96), isClosed: true, recurredWithin30Days: true },
          { createdAt: hoursAgo(50), closedAt: hoursAgo(46), isClosed: true, recurredWithin30Days: false },
        ],
      };
      expect(computeAssetReliability(inputs).failureRecurrenceRate).toBeCloseTo(0.5, 5);
    });
  });

  describe('lifecycleCost', () => {
    it('sums spare part cost and labor cost', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        spareUsages: [{ totalCost: 1000 }, { totalCost: 500 }],
        laborAndPmCost: 2000,
      };
      expect(computeAssetReliability(inputs).lifecycleCost).toBe(3500);
    });

    it('defaults to 0 labor cost when not provided', () => {
      const inputs: AssetReliabilityInputs = {
        ...emptyInputs,
        spareUsages: [{ totalCost: 750 }],
      };
      expect(computeAssetReliability(inputs).lifecycleCost).toBe(750);
    });
  });
});
