import { describe, expect, it } from 'vitest';
import {
  calculateMTTR,
  calculateMTBF,
  calculatePMCompliance,
  calculateSlaCompliance,
  calculateCostBreakdown,
  integrateEnergyKwh,
  calculateSpecificEnergyConsumption,
  calculatePeakDemandFactor,
  calculateLoadFactor,
  summarizeEnergy,
} from './index';
import { DowntimeRecord, WorkOrder, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';

describe('ReportingEngine', () => {
  describe('calculateMTTR', () => {
    it('returns 0 if no breakdowns', () => {
      const records: Partial<DowntimeRecord>[] = [
        { id: '1', assetId: 'a1', isPlanned: true, tenantId: 't1', startedAt: new Date() },
      ];
      expect(calculateMTTR(records as DowntimeRecord[])).toBe(0);
    });

    it('calculates average repair time for breakdowns', () => {
      const records: Partial<DowntimeRecord>[] = [
        { isPlanned: false, durationMinutes: 60 },
        { isPlanned: false, durationMinutes: 120 },
        { isPlanned: true, durationMinutes: 300 }, // Planned, should be ignored
      ];
      expect(calculateMTTR(records as DowntimeRecord[])).toBe(90); // (60 + 120) / 2
    });
  });

  describe('calculateMTBF', () => {
    it('returns total time if no breakdowns', () => {
      const records: Partial<DowntimeRecord>[] = [{ isPlanned: true, durationMinutes: 60 }];
      expect(calculateMTBF(records as DowntimeRecord[], 1000)).toBe(1000);
    });

    it('calculates average uptime between breakdowns', () => {
      const records: Partial<DowntimeRecord>[] = [
        { isPlanned: false, durationMinutes: 60 },
        { isPlanned: false, durationMinutes: 40 },
      ];
      // Total time = 1100, Downtime = 100, Uptime = 1000, 2 breakdowns -> MTBF = 500
      expect(calculateMTBF(records as DowntimeRecord[], 1100)).toBe(500);
    });
  });

  describe('calculatePMCompliance', () => {
    it('returns 100 if no PM orders', () => {
      const orders: Partial<WorkOrder>[] = [{ type: WorkOrderType.Breakdown }];
      expect(calculatePMCompliance(orders as WorkOrder[])).toBe(100);
    });

    it('calculates percentage of completed PMs', () => {
      const orders: Partial<WorkOrder>[] = [
        { type: WorkOrderType.Maintenance, status: WorkOrderStatus.Completed },
        { type: WorkOrderType.Maintenance, status: WorkOrderStatus.Approved },
        { type: WorkOrderType.Maintenance, status: WorkOrderStatus.InProgress },
        { type: WorkOrderType.Maintenance, status: WorkOrderStatus.Draft },
        { type: WorkOrderType.Breakdown, status: WorkOrderStatus.Completed }, // Ignored
      ];
      // 4 PMs, 2 completed/approved -> 50%
      expect(calculatePMCompliance(orders as WorkOrder[])).toBe(50);
    });
  });

  describe('calculateSlaCompliance', () => {
    it('#498 the share of the tasks finished in time', () => {
      expect(calculateSlaCompliance({ total: 4, slaBreached: 1 })).toBe(75);
    });

    it('#498 no completed task has no share', () => {
      expect(calculateSlaCompliance({ total: 0, slaBreached: 0 })).toBeUndefined();
    });
  });

  describe('calculateCostBreakdown', () => {
    it('aggregates cost per category', () => {
      const orders: Partial<WorkOrder>[] = [
        { id: '1', type: WorkOrderType.Maintenance },
        { id: '2', type: WorkOrderType.Maintenance },
        { id: '3', type: WorkOrderType.Breakdown },
      ];
      const costGetter = (id: string) => {
        if (id === '1') return 100;
        if (id === '2') return 200;
        if (id === '3') return 500;
        return 0;
      };

      const result = calculateCostBreakdown(orders as WorkOrder[], costGetter);
      expect(result[WorkOrderType.Maintenance]).toBe(300);
      expect(result[WorkOrderType.Breakdown]).toBe(500);
    });
  });

  describe('Energy KPIs', () => {
    const t0 = new Date('2026-05-20T00:00:00Z');
    const hour = 60 * 60 * 1000;

    it('integrates kWh via the trapezoidal rule', () => {
      // Constant 10 kW for 4 hours = 40 kWh
      const readings = [
        { value: 10, timestamp: new Date(t0) },
        { value: 10, timestamp: new Date(t0.getTime() + hour) },
        { value: 10, timestamp: new Date(t0.getTime() + 2 * hour) },
        { value: 10, timestamp: new Date(t0.getTime() + 4 * hour) },
      ];
      expect(integrateEnergyKwh(readings)).toBeCloseTo(40, 1);
    });

    it('handles irregular sample spacing', () => {
      // Linear ramp from 0 to 20 kW over 2 hours = 20 kWh (triangle area)
      const readings = [
        { value: 0, timestamp: new Date(t0) },
        { value: 20, timestamp: new Date(t0.getTime() + 2 * hour) },
      ];
      expect(integrateEnergyKwh(readings)).toBeCloseTo(20, 1);
    });

    it('returns 0 kWh for fewer than two samples', () => {
      expect(integrateEnergyKwh([])).toBe(0);
      expect(integrateEnergyKwh([{ value: 100, timestamp: t0 }])).toBe(0);
    });

    it('calculates specific energy consumption', () => {
      expect(calculateSpecificEnergyConsumption(50, 1000)).toBe(0.05);
      expect(calculateSpecificEnergyConsumption(50, 0)).toBe(0);
    });

    it('flags spiky load profiles via peak demand factor', () => {
      const readings = [
        { value: 5, timestamp: t0 },
        { value: 5, timestamp: new Date(t0.getTime() + hour) },
        { value: 50, timestamp: new Date(t0.getTime() + 2 * hour) },
      ];
      expect(calculatePeakDemandFactor(readings)).toBeGreaterThan(2);
      expect(calculateLoadFactor(readings)).toBeLessThan(0.5);
    });

    it('summarizes everything in one pass', () => {
      const readings = [
        { value: 10, timestamp: new Date(t0) },
        { value: 20, timestamp: new Date(t0.getTime() + hour) },
        { value: 30, timestamp: new Date(t0.getTime() + 2 * hour) },
      ];
      const summary = summarizeEnergy(readings, { goodPieces: 100, tariffPerKwh: 8 });
      expect(summary.peakKw).toBe(30);
      expect(summary.avgKw).toBeCloseTo(20, 1);
      expect(summary.kwh).toBeGreaterThan(0);
      expect(summary.specificEnergyConsumption).toBeGreaterThan(0);
      expect(summary.cost).toBeGreaterThan(0);
    });
  });
});
