import { CompletedSlaTaskCounts, DowntimeRecord, WorkOrder, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';

export * from './gst';
export * from './certification';

/**
 * Mean Time To Repair (MTTR): Average time taken to fix a breakdown.
 * Formula: Sum of repair durations / Number of breakdowns.
 */
export function calculateMTTR(records: DowntimeRecord[]): number {
  const breakdownRecords = records.filter((r) => !r.isPlanned && r.durationMinutes);
  if (breakdownRecords.length === 0) return 0;
  const totalDowntime = breakdownRecords.reduce((sum, r) => sum + (r.durationMinutes || 0), 0);
  return Number((totalDowntime / breakdownRecords.length).toFixed(2));
}

/**
 * Mean Time Between Failures (MTBF): Average uptime between breakdowns.
 * Formula: (Total Time - Total Downtime) / Number of breakdowns.
 */
export function calculateMTBF(records: DowntimeRecord[], totalTimeRangeMinutes: number): number {
  const breakdownRecords = records.filter((r) => !r.isPlanned);
  if (breakdownRecords.length === 0) return totalTimeRangeMinutes;
  const totalDowntime = breakdownRecords.reduce((sum, r) => sum + (r.durationMinutes || 0), 0);
  const uptime = totalTimeRangeMinutes - totalDowntime;
  return Number((uptime / breakdownRecords.length).toFixed(2));
}

/**
 * PM Compliance: Percentage of preventive maintenance work orders completed vs total PM work orders.
 */
export function calculatePMCompliance(workOrders: WorkOrder[]): number {
  const pmOrders = workOrders.filter((wo) => wo.type === WorkOrderType.Maintenance);
  if (pmOrders.length === 0) return 100;
  const completedPm = pmOrders.filter(
    (wo) => wo.status === WorkOrderStatus.Completed || wo.status === WorkOrderStatus.Approved,
  ).length;
  return Number(((completedPm / pmOrders.length) * 100).toFixed(2));
}

/**
 * SLA Compliance: Percentage of the completed tasks with an agreed time that were finished within it.
 * Undefined when there is no such task.
 */
export function calculateSlaCompliance({ total, slaBreached }: CompletedSlaTaskCounts): number | undefined {
  return total === 0 ? undefined : ((total - slaBreached) / total) * 100;
}

/**
 * Cost Breakdown: Aggregates costs per work order category.
 */
export function calculateCostBreakdown(workOrders: WorkOrder[], costGetter: (woId: string) => number): Record<string, number> {
  const breakdown: Record<string, number> = {};
  for (const wo of workOrders) {
    const cost = costGetter(wo.id);
    breakdown[wo.type] = (breakdown[wo.type] || 0) + cost;
  }
  return breakdown;
}

// ─── Energy / IoT KPIs ───────────────────────────────────────────────────────
//
// Indian factories already meter their equipment for compliance with the Bureau of
// Energy Efficiency and to feed boardroom dashboards. These functions turn meter
// readings into the standard production-economics ratios that plant managers care
// about — none of UpKeep, MaintainX, or Oxmaint expose these out of the box.

export interface EnergyReading {
  /** kW (active power) or other instantaneous-rate reading. */
  value: number;
  timestamp: Date;
}

/**
 * Energy consumed (kWh) by integrating instantaneous-power readings over time using
 * the trapezoidal rule. Robust to irregular sample spacing (vendor sensors don't
 * always send at exactly N-second intervals).
 *
 * Assumes `value` is in kW. Multiply the output by your tariff (₹/kWh) to get cost.
 */
export function integrateEnergyKwh(readings: EnergyReading[]): number {
  if (readings.length < 2) return 0;
  const sorted = [...readings].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  let kwh = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    const dtHours = (sorted[i].timestamp.getTime() - sorted[i - 1].timestamp.getTime()) / 3_600_000;
    const avgPower = (sorted[i].value + sorted[i - 1].value) / 2;
    kwh += avgPower * dtHours;
  }
  return Number(kwh.toFixed(3));
}

/**
 * Specific Energy Consumption (SEC): energy used per unit of good output.
 * The headline KPI for Bureau of Energy Efficiency PAT scheme reporting and
 * for benchmarking similar lines across sites.
 *
 *   SEC = kWh consumed / good pieces produced
 *
 * Returns 0 when there is no output (avoids division-by-zero in dashboards).
 */
export function calculateSpecificEnergyConsumption(kwh: number, goodPieces: number): number {
  if (goodPieces <= 0) return 0;
  return Number((kwh / goodPieces).toFixed(4));
}

/**
 * Peak Demand Factor: ratio of peak demand to average demand over the window.
 * Values close to 1 indicate a flat (efficient) load profile; values > 2 signal
 * spiky operations that may attract penalty tariffs from the discom.
 */
export function calculatePeakDemandFactor(readings: EnergyReading[]): number {
  if (readings.length === 0) return 0;
  const values = readings.map((r) => r.value);
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
  if (avg === 0) return 0;
  const peak = Math.max(...values);
  return Number((peak / avg).toFixed(2));
}

/**
 * Load Factor: average demand / peak demand. Inverse of peak demand factor and the
 * shape most plant managers expect to see on a board slide. Closer to 1 is better.
 */
export function calculateLoadFactor(readings: EnergyReading[]): number {
  const peakFactor = calculatePeakDemandFactor(readings);
  if (peakFactor === 0) return 0;
  return Number((1 / peakFactor).toFixed(2));
}

/**
 * Energy cost over a window given a flat ₹/kWh tariff. Most Indian SMB DISCOM
 * tariffs are tiered (slab) — pass a piecewise function instead for accurate billing.
 */
export function calculateEnergyCost(readings: EnergyReading[], tariffPerKwh: number): number {
  const kwh = integrateEnergyKwh(readings);
  return Number((kwh * tariffPerKwh).toFixed(2));
}

export interface EnergySummary {
  kwh: number;
  peakKw: number;
  avgKw: number;
  loadFactor: number;
  specificEnergyConsumption?: number;
  cost?: number;
}

/**
 * One-shot rollup used by the IoT dashboard widget and the reports module.
 * Returns every common energy KPI in one pass over the readings.
 */
export function summarizeEnergy(
  readings: EnergyReading[],
  options: { goodPieces?: number; tariffPerKwh?: number } = {},
): EnergySummary {
  if (readings.length === 0) {
    return { kwh: 0, peakKw: 0, avgKw: 0, loadFactor: 0 };
  }
  const kwh = integrateEnergyKwh(readings);
  const values = readings.map((r) => r.value);
  const peakKw = Math.max(...values);
  const avgKw = Number((values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(2));
  const loadFactor = calculateLoadFactor(readings);
  const specificEnergyConsumption =
    options.goodPieces !== undefined ? calculateSpecificEnergyConsumption(kwh, options.goodPieces) : undefined;
  const cost = options.tariffPerKwh !== undefined ? Number((kwh * options.tariffPerKwh).toFixed(2)) : undefined;

  return { kwh, peakKw, avgKw, loadFactor, specificEnergyConsumption, cost };
}
