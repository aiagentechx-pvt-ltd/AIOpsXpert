import { describe, expect, it } from 'vitest';
import { 
  CalibrationIntervalType, 
  CalibrationResult, 
  CalibrationSchedule, 
  CalibrationRecord,
  PmCategory,
  IndustryType
} from '@aiopsxpert/domain';
import { 
  checkCalibrationStatus, 
  calculateNextDueDate, 
  validateCalibrationRecord, 
  CalibrationToleranceExceededError,
  CalibrationMissingFieldError,
  shouldAutoCreateWorkOrder,
  hasWorkOrderForDueDate
} from './index';

describe('CalibrationEngine', () => {
  const tenantId = 'tenant_pharma';
  const assetId = 'asset_scale_001';
  
  const mockSchedule: CalibrationSchedule = {
    id: 'sched_001',
    tenantId,
    assetId,
    intervalType: CalibrationIntervalType.Days,
    intervalValue: 30,
    nextDueDate: new Date('2026-05-20T10:00:00Z'),
    standardReference: 'ISO 17025',
    autoCreateWorkOrder: true,
    responsibleRole: 'calibration_tech',
    tolerance: '0.01',
    isActive: true,
    version: 1
  };

  describe('checkCalibrationStatus', () => {
    it('returns overdue when past due date', () => {
      const now = new Date('2026-05-21T10:00:00Z');
      const status = checkCalibrationStatus(mockSchedule, now);
      expect(status.isOverdue).toBe(true);
      expect(status.daysOverdue).toBe(1);
    });

    it('returns due when within warning window (7 days)', () => {
      const now = new Date('2026-05-15T10:00:00Z');
      const status = checkCalibrationStatus(mockSchedule, now);
      expect(status.isDue).toBe(true);
      expect(status.isOverdue).toBe(false);
      expect(status.daysUntilDue).toBe(5);
    });

    it('returns healthy when far from due date', () => {
      const now = new Date('2026-05-01T10:00:00Z');
      const status = checkCalibrationStatus(mockSchedule, now);
      expect(status.isDue).toBe(false);
      expect(status.isOverdue).toBe(false);
      expect(status.daysUntilDue).toBe(19);
    });
  });

  describe('calculateNextDueDate', () => {
    it('advances by interval days', () => {
      const completedAt = new Date('2026-05-10T10:00:00Z');
      const nextDue = calculateNextDueDate(mockSchedule, completedAt);
      expect(nextDue.toISOString()).toBe('2026-06-09T10:00:00.000Z'); // 30 days later
    });
  });

  describe('validateCalibrationRecord', () => {
    const validRecord: CalibrationRecord = {
      id: 'rec_001',
      tenantId,
      assetId,
      calibratedBy: 'user_tech',
      calibratedAt: new Date(),
      result: CalibrationResult.Pass,
      referenceStandard: 'NIST Scale Weight',
      measuredValue: 100.005,
      expectedValue: 100.000,
      tolerance: 0.01
    };

    it('passes for valid record within tolerance', () => {
      expect(() => validateCalibrationRecord(validRecord, mockSchedule)).not.toThrow();
    });

    it('throws CalibrationToleranceExceededError when deviation > tolerance', () => {
      const failingRecord = { ...validRecord, measuredValue: 100.015 };
      expect(() => validateCalibrationRecord(failingRecord, mockSchedule))
        .toThrow(CalibrationToleranceExceededError);
    });

    it('throws CalibrationMissingFieldError for missing technician', () => {
      const invalidRecord = { ...validRecord, calibratedBy: '' };
      expect(() => validateCalibrationRecord(invalidRecord, mockSchedule))
        .toThrow(CalibrationMissingFieldError);
    });
  });

  describe('shouldAutoCreateWorkOrder', () => {
    const mockTenantConfig: any = {
      enableCalibration: true
    };

    it('returns true when enabled and schedule is active', () => {
      expect(shouldAutoCreateWorkOrder(mockSchedule, mockTenantConfig)).toBe(true);
    });

    it('returns false when calibration disabled for tenant', () => {
      expect(shouldAutoCreateWorkOrder(mockSchedule, { ...mockTenantConfig, enableCalibration: false }))
        .toBe(false);
    });

    it('returns false when schedule is inactive', () => {
      expect(shouldAutoCreateWorkOrder({ ...mockSchedule, isActive: false }, mockTenantConfig))
        .toBe(false);
    });
  });

  it.each([
    { stored: 'the same date', lastWorkOrderDueDate: new Date('2026-05-20T10:00:00Z'), expected: true },
    { stored: 'an earlier date', lastWorkOrderDueDate: new Date('2026-04-20T10:00:00Z'), expected: false },
    { stored: 'no date', lastWorkOrderDueDate: undefined, expected: false },
  ])('#416 a due date has its work order when $stored is stored: $expected', ({ lastWorkOrderDueDate, expected }) => {
    expect(hasWorkOrderForDueDate({ ...mockSchedule, lastWorkOrderDueDate })).toBe(expected);
  });
});
