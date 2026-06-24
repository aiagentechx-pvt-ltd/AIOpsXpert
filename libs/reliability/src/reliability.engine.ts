/**
 * Reliability KPI Engine — pure function, no NestJS / TypeORM.
 *
 * Computes industry-standard reliability metrics (MTTR, MTBF, uptime,
 * failure recurrence rate, lifecycle cost) from pre-fetched data arrays.
 * All inputs are plain objects; all outputs are plain numbers or structs.
 */

export interface DowntimeWindow {
  startedAt: Date;
  endedAt?: Date;
  isPlanned: boolean;
}

export interface CorrectiveWorkOrder {
  createdAt: Date;
  closedAt?: Date;
  isClosed: boolean;
  recurredWithin30Days: boolean;
}

export interface SparePartUsageRecord {
  totalCost: number;
}

export interface AssetReliabilityInputs {
  /** ISO-duration window for the analysis (e.g. 90 days). */
  windowDays: number;

  /** All downtime records within the window for this asset. */
  downtimeEvents: DowntimeWindow[];

  /** Corrective (failure-driven) closed work orders in the window. */
  correctiveWorkOrders: CorrectiveWorkOrder[];

  /** Spare part usages within the window. */
  spareUsages: SparePartUsageRecord[];

  /** Labor + PM cost estimate for the window (optional; 0 if unknown). */
  laborAndPmCost?: number;
}

export interface AssetReliabilityKpis {
  /** Mean Time To Repair in hours. Null if no completed corrective WOs. */
  mttr: number | null;

  /** Mean Time Between Failures in hours. Null if fewer than 2 failures. */
  mtbf: number | null;

  /** Uptime as a fraction (0–1) over the window. */
  uptime: number;

  /** Failure recurrence rate: proportion of corrective WOs that recurred within 30 days. */
  failureRecurrenceRate: number;

  /** Total lifecycle cost (spare parts + labor/PM) within the window. */
  lifecycleCost: number;

  /** Window used for computations, in hours. */
  windowHours: number;

  /** Total unplanned downtime in hours within the window. */
  unplannedDowntimeHours: number;
}

function hoursBetween(a: Date, b: Date): number {
  return Math.max(0, (b.getTime() - a.getTime()) / 3_600_000);
}

export function computeAssetReliability(inputs: AssetReliabilityInputs): AssetReliabilityKpis {
  const windowHours = inputs.windowDays * 24;

  // Unplanned downtime hours
  const unplannedDowntimeHours = inputs.downtimeEvents
    .filter((d) => !d.isPlanned)
    .reduce((sum, d) => {
      const end = d.endedAt ?? new Date();
      return sum + hoursBetween(d.startedAt, end);
    }, 0);

  // Uptime fraction
  const uptime = windowHours > 0
    ? Math.max(0, Math.min(1, (windowHours - unplannedDowntimeHours) / windowHours))
    : 1;

  // MTTR: average time to close a corrective WO
  const closedCorrectiveWos = inputs.correctiveWorkOrders.filter((wo) => wo.isClosed && wo.closedAt);
  const mttr =
    closedCorrectiveWos.length > 0
      ? closedCorrectiveWos.reduce((sum, wo) => sum + hoursBetween(wo.createdAt, wo.closedAt!), 0) /
        closedCorrectiveWos.length
      : null;

  // MTBF: window hours / number of failures (we treat each corrective WO as one failure event)
  const failureCount = inputs.correctiveWorkOrders.length;
  const mtbf = failureCount >= 2 ? (windowHours - unplannedDowntimeHours) / failureCount : null;

  // Failure recurrence rate
  const failureRecurrenceRate =
    closedCorrectiveWos.length > 0
      ? inputs.correctiveWorkOrders.filter((wo) => wo.recurredWithin30Days).length /
        closedCorrectiveWos.length
      : 0;

  // Lifecycle cost
  const sparePartCost = inputs.spareUsages.reduce((sum, u) => sum + u.totalCost, 0);
  const lifecycleCost = sparePartCost + (inputs.laborAndPmCost ?? 0);

  return {
    mttr,
    mtbf,
    uptime,
    failureRecurrenceRate,
    lifecycleCost,
    windowHours,
    unplannedDowntimeHours,
  };
}
