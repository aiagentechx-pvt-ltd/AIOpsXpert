import { computeVendorIntelligence, VendorIntelligenceInput } from './vendor-intelligence';
import { ServiceContractType, ContractCoverageType } from './interfaces';
import { CalibrationResult, CalibrationIntervalType } from './calibration.interfaces';

const NOW = new Date('2026-05-24T00:00:00Z');

function makeContract(overrides: Partial<any> = {}): any {
  return {
    id: 'c1',
    tenantId: 't1',
    vendorId: 'v1',
    contractNumber: 'CN-001',
    contractType: ServiceContractType.Amc,
    coverageType: ContractCoverageType.Full,
    startDate: new Date('2026-01-01'),
    endDate: new Date('2027-01-01'),
    isActive: true,
    assetId: 'a1',
    autoRenew: false,
    ...overrides,
  };
}

function makeWo(id: string, completedAt: Date, createdAt: Date): any {
  return { id, status: 'completed', completedAt, createdAt };
}

function makeSchedule(id: string, assetId: string, nextDueDate: Date): any {
  return {
    id,
    tenantId: 't1',
    assetId,
    intervalType: CalibrationIntervalType.Days,
    intervalValue: 180,
    nextDueDate,
    standardReference: 'IEC 60601',
    autoCreateWorkOrder: false,
    responsibleRole: 'bmet',
    isActive: true,
    version: 1,
  };
}

function makeCalRecord(scheduleId: string, assetId: string, calibratedAt: Date): any {
  return {
    id: 'r1',
    tenantId: 't1',
    assetId,
    scheduleId,
    calibratedBy: 'user1',
    calibratedAt,
    result: CalibrationResult.Pass,
    referenceStandard: 'IEC 60601',
  };
}

describe('computeVendorIntelligence', () => {
  const emptyInput: VendorIntelligenceInput = {
    contracts: [],
    closedWorkOrdersByAsset: {},
    calibrationSchedulesByAsset: {},
    calibrationRecordsByAsset: {},
  };

  it('returns all nulls when there is no data', () => {
    const result = computeVendorIntelligence(emptyInput, NOW);
    expect(result.amcCompliancePct).toBeNull();
    expect(result.failureAttributionRate).toBeNull();
    expect(result.calibrationTimelinessPct).toBeNull();
    expect(result.coveredAssetCount).toBe(0);
  });

  describe('amcCompliancePct', () => {
    it('returns 100 when all AMC contracts are active', () => {
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [
          makeContract({ id: 'c1', assetId: 'a1' }),
          makeContract({ id: 'c2', assetId: 'a2' }),
        ],
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.amcCompliancePct).toBe(100);
      expect(result.activeAmcContracts).toBe(2);
      expect(result.totalAmcContracts).toBe(2);
    });

    it('returns 50 when half of AMC contracts are expired', () => {
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [
          makeContract({ id: 'c1', assetId: 'a1', endDate: new Date('2027-01-01') }),
          makeContract({ id: 'c2', assetId: 'a2', endDate: new Date('2025-01-01') }),
        ],
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.amcCompliancePct).toBe(50);
    });

    it('returns null when no AMC contracts (only Warranty)', () => {
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ id: 'c1', contractType: ServiceContractType.Warranty })],
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.amcCompliancePct).toBeNull();
    });
  });

  describe('failureAttributionRate', () => {
    it('returns 0 when no WOs recur within 30 days', () => {
      const closed = new Date('2026-02-01');
      const nextCreated = new Date('2026-04-01');
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        closedWorkOrdersByAsset: {
          a1: [
            makeWo('w1', closed, new Date('2026-01-01')),
            makeWo('w2', nextCreated, new Date('2026-04-01')),
          ],
        },
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.failureAttributionRate).toBe(0);
    });

    it('#167 TC1 one of two closed work orders recurring within 30 days gives a failure attribution rate of 50', () => {
      const closedAt = new Date('2026-02-01');
      const recurrenceCreated = new Date('2026-02-10'); // 9 days later
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        closedWorkOrdersByAsset: {
          a1: [
            makeWo('w1', closedAt, new Date('2026-01-01')),
            makeWo('w2', new Date('2026-02-15'), recurrenceCreated),
          ],
        },
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.failureAttributionRate).toBe(50);
      expect(result.failureAttributedWoCount).toBe(1);
      expect(result.totalClosedWoCount).toBe(2);
    });

    it('returns null when no closed work orders exist', () => {
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        closedWorkOrdersByAsset: {},
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.failureAttributionRate).toBeNull();
    });
  });

  describe('calibrationTimelinessPct', () => {
    it('returns 100 when all calibrations are on time', () => {
      const dueDate = new Date('2026-03-01');
      const doneDate = new Date('2026-02-28');
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        calibrationSchedulesByAsset: { a1: [makeSchedule('s1', 'a1', dueDate)] },
        calibrationRecordsByAsset: { a1: [makeCalRecord('s1', 'a1', doneDate)] },
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.calibrationTimelinessPct).toBe(100);
      expect(result.timelyCalibrationCount).toBe(1);
    });

    it('returns 0 when calibration was done 8 days after due (exceeds 7-day grace)', () => {
      const dueDate = new Date('2026-03-01');
      const lateDate = new Date('2026-03-09');
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        calibrationSchedulesByAsset: { a1: [makeSchedule('s1', 'a1', dueDate)] },
        calibrationRecordsByAsset: { a1: [makeCalRecord('s1', 'a1', lateDate)] },
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.calibrationTimelinessPct).toBe(0);
    });

    it('counts calibration done on last day of grace as timely', () => {
      const dueDate = new Date('2026-03-01');
      const graceEnd = new Date('2026-03-08'); // exactly 7 days after
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        calibrationSchedulesByAsset: { a1: [makeSchedule('s1', 'a1', dueDate)] },
        calibrationRecordsByAsset: { a1: [makeCalRecord('s1', 'a1', graceEnd)] },
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.calibrationTimelinessPct).toBe(100);
    });

    it('returns null when no calibration records exist', () => {
      const input: VendorIntelligenceInput = {
        ...emptyInput,
        contracts: [makeContract({ assetId: 'a1' })],
        calibrationSchedulesByAsset: { a1: [makeSchedule('s1', 'a1', new Date())] },
        calibrationRecordsByAsset: {},
      };
      const result = computeVendorIntelligence(input, NOW);
      expect(result.calibrationTimelinessPct).toBeNull();
    });
  });

  it('counts covered assets correctly from contract assetIds', () => {
    const input: VendorIntelligenceInput = {
      ...emptyInput,
      contracts: [
        makeContract({ id: 'c1', assetId: 'a1' }),
        makeContract({ id: 'c2', assetId: 'a2' }),
        makeContract({ id: 'c3', assetId: undefined }),
      ],
    };
    const result = computeVendorIntelligence(input, NOW);
    expect(result.coveredAssetCount).toBe(2);
  });
});
