import {
  ProcessWorkflowDefinition,
  ProcessWorkflowDefinitionVersion,
  ProcessWorkflowInstance,
  ProcessWorkflowStatus,
  Batch,
  BatchAssetLink,
  LineClearanceRecord,
  LineClearanceStatus,
} from './process-workflow.interfaces';
import { RegulatedAuditLedgerRow, EvidenceRecord } from './regulated-audit-ledger';

// ── Definition repositories ──────────────────────────────────────────────────

export interface ProcessWorkflowDefinitionRepository {
  findById(tenantId: string, id: string): Promise<ProcessWorkflowDefinition | null>;
  findByCode(tenantId: string, code: string): Promise<ProcessWorkflowDefinition | null>;
  listActive(tenantId: string): Promise<ProcessWorkflowDefinition[]>;
  save(def: ProcessWorkflowDefinition): Promise<ProcessWorkflowDefinition>;
}

export interface ProcessWorkflowDefinitionVersionRepository {
  findById(tenantId: string, id: string): Promise<ProcessWorkflowDefinitionVersion | null>;
  /** Returns the single frozen (active) version for a definition, or null if none frozen. */
  findActiveByDefinition(tenantId: string, definitionId: string): Promise<ProcessWorkflowDefinitionVersion | null>;
  listByDefinition(tenantId: string, definitionId: string): Promise<ProcessWorkflowDefinitionVersion[]>;
  save(version: ProcessWorkflowDefinitionVersion): Promise<ProcessWorkflowDefinitionVersion>;
}

// ── Instance repository ──────────────────────────────────────────────────────

export interface ProcessWorkflowInstanceRepository {
  findById(tenantId: string, id: string): Promise<ProcessWorkflowInstance | null>;
  findByBatch(tenantId: string, batchId: string): Promise<ProcessWorkflowInstance[]>;
  findByAsset(tenantId: string, assetId: string): Promise<ProcessWorkflowInstance[]>;
  listByTenant(tenantId: string, filter?: { status?: ProcessWorkflowStatus }): Promise<ProcessWorkflowInstance[]>;
  save(instance: ProcessWorkflowInstance): Promise<ProcessWorkflowInstance>;
}

// ── Regulated audit ledger repository ───────────────────────────────────────

export interface RegulatedAuditLedgerRepository {
  /** Append-only. Computes rowHash before insert. Never calls UPDATE. */
  append(row: Omit<RegulatedAuditLedgerRow, 'id' | 'rowHash'>): Promise<RegulatedAuditLedgerRow>;
  /** Returns rows ordered ascending by sequence for chain verification. */
  listByAggregate(tenantId: string, aggregateType: string, aggregateId: string): Promise<RegulatedAuditLedgerRow[]>;
  /** Returns the most recent row (highest sequence) for prevHash chaining. */
  getLastRow(tenantId: string, aggregateType: string, aggregateId: string): Promise<RegulatedAuditLedgerRow | null>;
}

// ── Evidence record repository ───────────────────────────────────────────────

export interface EvidenceRecordRepository {
  save(record: EvidenceRecord): Promise<EvidenceRecord>;
  findById(tenantId: string, id: string): Promise<EvidenceRecord | null>;
  findByInstance(tenantId: string, instanceId: string): Promise<EvidenceRecord[]>;
  /** Idempotency check: returns existing record for the key if already uploaded. */
  findByIdempotencyKey(tenantId: string, key: string): Promise<EvidenceRecord | null>;
  markVerified(tenantId: string, id: string, verifiedAt: Date): Promise<void>;
}

// ── Batch repository ─────────────────────────────────────────────────────────

export interface BatchRepository {
  findById(tenantId: string, id: string): Promise<Batch | null>;
  findByBatchNumber(tenantId: string, batchNumber: string): Promise<Batch | null>;
  save(batch: Batch): Promise<Batch>;
  listByTenant(tenantId: string): Promise<Batch[]>;
  linkAsset(link: BatchAssetLink): Promise<BatchAssetLink>;
  findAssetLinks(tenantId: string, batchId: string): Promise<BatchAssetLink[]>;
}

// ── Line clearance repository (Wave 2 service depends on this) ───────────────

export interface LineClearanceRepository {
  findById(tenantId: string, id: string): Promise<LineClearanceRecord | null>;
  findByInstance(tenantId: string, instanceId: string): Promise<LineClearanceRecord | null>;
  listByTenant(tenantId: string, filter?: { status?: LineClearanceStatus }): Promise<LineClearanceRecord[]>;
  save(record: LineClearanceRecord): Promise<LineClearanceRecord>;
}
