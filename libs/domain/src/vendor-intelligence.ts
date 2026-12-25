import { ServiceContract, ServiceContractType, WorkOrder } from './interfaces';
import { CalibrationRecord, CalibrationSchedule } from './calibration.interfaces';

export interface VendorIntelligenceInput {
  contracts: ServiceContract[];
  closedWorkOrdersByAsset: Record<string, WorkOrder[]>;
  calibrationSchedulesByAsset: Record<string, CalibrationSchedule[]>;
  calibrationRecordsByAsset: Record<string, CalibrationRecord[]>;
}

export interface VendorIntelligenceReport {
  coveredAssetCount: number;
  amcCompliancePct: number | null;
  activeAmcContracts: number;
  totalAmcContracts: number;
  /** Percentage of all closed work orders on the vendor's covered assets followed by another closed one raised on the same asset no later than 30 days after the closing. The latest on each asset counts in the total, although nothing follows it yet. */
  failureAttributionRate: number | null;
  failureAttributedWoCount: number;
  totalClosedWoCount: number;
  calibrationTimelinessPct: number | null;
  timelyCalibrationCount: number;
  totalCalibrationCount: number;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const CALIBRATION_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

export function computeVendorIntelligence(
  input: VendorIntelligenceInput,
  now: Date = new Date(),
): VendorIntelligenceReport {
  const amcContracts = input.contracts.filter(
    (c) => c.contractType === ServiceContractType.Amc,
  );
  const activeAmcContracts = amcContracts.filter(
    (c) => c.isActive && new Date(c.endDate) > now,
  );
  const amcCompliancePct =
    amcContracts.length > 0
      ? Math.round((activeAmcContracts.length / amcContracts.length) * 100)
      : null;

  let totalClosedWoCount = 0;
  let failureAttributedWoCount = 0;
  for (const wos of Object.values(input.closedWorkOrdersByAsset)) {
    const closed = wos
      .filter((w) => w.completedAt)
      .sort((a, b) => new Date(a.completedAt!).getTime() - new Date(b.completedAt!).getTime());
    for (let i = 0; i < closed.length; i++) {
      totalClosedWoCount++;
      const closedAtMs = new Date(closed[i].completedAt!).getTime();
      const recurred = closed.slice(i + 1).some(
        (next) => new Date(next.createdAt).getTime() - closedAtMs <= THIRTY_DAYS_MS,
      );
      if (recurred) failureAttributedWoCount++;
    }
  }
  const failureAttributionRate =
    totalClosedWoCount > 0
      ? Math.round((failureAttributedWoCount / totalClosedWoCount) * 100)
      : null;

  let totalCalibrationCount = 0;
  let timelyCalibrationCount = 0;
  for (const [assetId, schedules] of Object.entries(input.calibrationSchedulesByAsset)) {
    const records = input.calibrationRecordsByAsset[assetId] ?? [];
    for (const schedule of schedules) {
      const recordsForSchedule = records.filter((r) => r.scheduleId === schedule.id);
      for (const record of recordsForSchedule) {
        totalCalibrationCount++;
        const deadline = new Date(schedule.nextDueDate).getTime() + CALIBRATION_GRACE_MS;
        if (new Date(record.calibratedAt).getTime() <= deadline) {
          timelyCalibrationCount++;
        }
      }
    }
  }
  const calibrationTimelinessPct =
    totalCalibrationCount > 0
      ? Math.round((timelyCalibrationCount / totalCalibrationCount) * 100)
      : null;

  const coveredAssetIds = new Set(
    input.contracts.map((c) => c.assetId).filter((id): id is string => Boolean(id)),
  );

  return {
    coveredAssetCount: coveredAssetIds.size,
    amcCompliancePct,
    activeAmcContracts: activeAmcContracts.length,
    totalAmcContracts: amcContracts.length,
    failureAttributionRate,
    failureAttributedWoCount,
    totalClosedWoCount,
    calibrationTimelinessPct,
    timelyCalibrationCount,
    totalCalibrationCount,
  };
}
