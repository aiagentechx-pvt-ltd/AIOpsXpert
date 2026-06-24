/**
 * Compliance Evidence Graph — NABH / TJC Audit Pack Composer
 *
 * Pure function: no NestJS, no TypeORM, no IO. All data is passed in; the
 * caller (apps/api ReportService) loads from repositories and passes the results.
 *
 * Output is a structured JSON payload ready for the ReportService to materialise
 * as a download or store in S3. PDF rendering is deferred (separate ticket) — the
 * payload is the authoritative record; the PDF is a view over it.
 *
 * This is the "Compliance Evidence Graph" referenced in the plan: a structured
 * JSON tree (PM history → calibration → downtime → e-signatures → procedures →
 * notes) that proves continuous readiness to a NABH/TJC surveyor.
 */

import type {
  WorkOrder,
  PmExecutionLog,
  ElectronicSignature,
  DowntimeRecord,
  Procedure,
  ProcedureStep,
} from '@aiopsxpert/domain';

// CalibrationRecord is in calibration.interfaces.ts which is re-exported from domain
// Use a structural interface here to avoid a hard dependency on the full domain index
interface CalibrationSummary {
  id: string;
  calibratedAt: Date;
  result: string;
  referenceStandard: string;
  measuredValue?: number;
  expectedValue?: number;
  tolerance?: number;
  notes?: string;
  certificateId?: string;
  calibratedBy: string;
}

export type AccreditationFramework = 'NABH' | 'TJC' | 'NABL';

export interface AuditPackAsset {
  assetId: string;
  assetName: string;
  assetCode?: string;
  assetCategoryName: string;
  siteId: string;
  siteName: string;
  serialNumber?: string;
}

export interface AuditPackPmRecord {
  scheduleId: string;
  scheduleName: string;
  executionDate: Date;
  status: string;
  workOrderId?: string;
  workOrderStatus?: string;
  completedBy?: string;
}

export interface AuditPackCalibrationRecord {
  calibrationId: string;
  calibratedAt: Date;
  result: string;
  referenceStandard: string;
  measuredValue?: number;
  expectedValue?: number;
  tolerance?: number;
  certificateId?: string;
  calibratedBy: string;
  notes?: string;
}

export interface AuditPackDowntimeRecord {
  downtimeId: string;
  startedAt: Date;
  endedAt?: Date;
  durationMinutes?: number;
  causeCategory: string;
  isPlanned: boolean;
  reportedBy: string;
}

export interface AuditPackSignature {
  signatureId: string;
  userId: string;
  reason: string;
  signedAt: Date;
  entityType: string;
  entityId: string;
}

export interface AuditPackProcedure {
  procedureId: string;
  procedureName: string;
  revision?: string;
  steps: Array<{
    stepId: string;
    title: string;
    isCritical: boolean;
  }>;
}

export interface AuditPackSummary {
  totalPmExecutions: number;
  pmComplianceRate: number;
  totalCalibrations: number;
  lastCalibrationDate?: Date;
  totalDowntimeMinutes: number;
  plannedDowntimeMinutes: number;
  unplannedDowntimeMinutes: number;
  uptimePercent: number;
  signatureCount: number;
}

export interface AuditPackPayload {
  packId: string;
  generatedAt: Date;
  framework: AccreditationFramework;
  tenantId: string;
  dateRange: { from: Date; to: Date };
  asset: AuditPackAsset;
  summary: AuditPackSummary;
  pmHistory: AuditPackPmRecord[];
  calibrationHistory: AuditPackCalibrationRecord[];
  downtimeHistory: AuditPackDowntimeRecord[];
  electronicSignatures: AuditPackSignature[];
  linkedProcedures: AuditPackProcedure[];
}

export interface AuditPackInput {
  framework: AccreditationFramework;
  tenantId: string;
  dateRange: { from: Date; to: Date };
  asset: AuditPackAsset;
  pmLogs: PmExecutionLog[];
  workOrders: WorkOrder[];
  calibrations: CalibrationSummary[];
  downtimes: DowntimeRecord[];
  signatures: ElectronicSignature[];
  procedures: Array<Procedure & { steps: ProcedureStep[] }>;
}

/**
 * Composes a NABH/TJC compliance audit pack for a single asset over a date range.
 * Returns a structured payload; the caller persists or streams it.
 *
 * @param input Pre-loaded domain objects for the asset / date range
 * @param newId UUID generator injected by the caller (enables deterministic testing)
 */
export function composeAuditPack(
  input: AuditPackInput,
  newId: () => string = () => Math.random().toString(36).slice(2, 18),
): AuditPackPayload {
  const { framework, tenantId, dateRange, asset } = input;
  const { from, to } = dateRange;

  // ── PM history ──────────────────────────────────────────────────────────────
  const pmHistory: AuditPackPmRecord[] = input.pmLogs
    .filter((log) => {
      const d = new Date(log.executionDate);
      return d >= from && d <= to;
    })
    .map((log) => {
      const relatedWo = input.workOrders.find((wo) => wo.id === log.workOrderId);
      return {
        scheduleId: log.scheduleId,
        scheduleName: (log as any).scheduleName ?? log.scheduleId,
        executionDate: new Date(log.executionDate),
        status: (log as any).status ?? 'generated',
        workOrderId: log.workOrderId,
        workOrderStatus: relatedWo?.status,
        completedBy: (relatedWo as any)?.completedBy,
      };
    });

  // ── Calibration history ──────────────────────────────────────────────────────
  const calibrationHistory: AuditPackCalibrationRecord[] = input.calibrations
    .filter((c) => {
      const d = new Date(c.calibratedAt);
      return d >= from && d <= to;
    })
    .map((c) => ({
      calibrationId: c.id,
      calibratedAt: new Date(c.calibratedAt),
      result: c.result,
      referenceStandard: c.referenceStandard,
      measuredValue: c.measuredValue,
      expectedValue: c.expectedValue,
      tolerance: c.tolerance,
      certificateId: c.certificateId,
      calibratedBy: c.calibratedBy,
      notes: c.notes,
    }));

  // ── Downtime history ─────────────────────────────────────────────────────────
  const downtimeHistory: AuditPackDowntimeRecord[] = input.downtimes
    .filter((d) => {
      const dt = new Date(d.reportedAt);
      return dt >= from && dt <= to;
    })
    .map((d) => ({
      downtimeId: d.id,
      startedAt: new Date(d.startedAt),
      endedAt: d.endedAt ? new Date(d.endedAt) : undefined,
      durationMinutes: d.durationMinutes,
      causeCategory: d.causeCategory,
      isPlanned: d.isPlanned,
      reportedBy: d.reportedBy,
    }));

  // ── Electronic signatures ────────────────────────────────────────────────────
  const electronicSignatures: AuditPackSignature[] = input.signatures
    .filter((s) => {
      const d = new Date(s.signedAt);
      return d >= from && d <= to;
    })
    .map((s) => ({
      signatureId: s.id,
      userId: s.userId,
      reason: s.reason,
      signedAt: new Date(s.signedAt),
      entityType: s.entityType,
      entityId: s.entityId,
    }));

  // ── Linked procedures ────────────────────────────────────────────────────────
  const linkedProcedures: AuditPackProcedure[] = input.procedures.map((p) => ({
    procedureId: p.id,
    procedureName: p.title,
    revision: (p as any).revision,
    steps: (p.steps ?? []).map((step) => ({
      stepId: step.id,
      title: step.title,
      isCritical: (step as any).isCritical ?? false,
    })),
  }));

  // ── Summary ──────────────────────────────────────────────────────────────────
  const totalPmExecutions = pmHistory.length;
  const completedPms = pmHistory.filter(
    (p) => p.workOrderStatus === 'completed' || p.workOrderStatus === 'approved',
  ).length;
  const pmComplianceRate =
    totalPmExecutions > 0 ? Number(((completedPms / totalPmExecutions) * 100).toFixed(1)) : 100;

  const lastCalibrationDate =
    calibrationHistory.length > 0
      ? calibrationHistory.reduce((latest, c) =>
          c.calibratedAt > latest ? c.calibratedAt : latest,
          calibrationHistory[0].calibratedAt,
        )
      : undefined;

  const windowMinutes = Math.max(1, (to.getTime() - from.getTime()) / 60000);
  const totalDowntime = downtimeHistory.reduce((sum, d) => sum + (d.durationMinutes ?? 0), 0);
  const plannedDowntime = downtimeHistory
    .filter((d) => d.isPlanned)
    .reduce((sum, d) => sum + (d.durationMinutes ?? 0), 0);
  const unplannedDowntime = totalDowntime - plannedDowntime;
  const uptimePercent = Number(
    (Math.max(0, ((windowMinutes - totalDowntime) / windowMinutes) * 100)).toFixed(1),
  );

  const summary: AuditPackSummary = {
    totalPmExecutions,
    pmComplianceRate,
    totalCalibrations: calibrationHistory.length,
    lastCalibrationDate,
    totalDowntimeMinutes: totalDowntime,
    plannedDowntimeMinutes: plannedDowntime,
    unplannedDowntimeMinutes: unplannedDowntime,
    uptimePercent,
    signatureCount: electronicSignatures.length,
  };

  return {
    packId: newId(),
    generatedAt: new Date(),
    framework,
    tenantId,
    dateRange,
    asset,
    summary,
    pmHistory,
    calibrationHistory,
    downtimeHistory,
    electronicSignatures,
    linkedProcedures,
  };
}
