import { TenantScoped, JsonObject } from './interfaces';

// ── Checklist / Gate definition types ───────────────────────────────────────

export type ChecklistResponseType = 'yes_no' | 'numeric' | 'text' | 'photo';

export interface ChecklistItemDefinition {
  id: string;
  sequenceOrder: number;
  text: string;
  responseType: ChecklistResponseType;
  isRequired: boolean;
  acceptanceCriteria?: string;
}

export interface GateDefinition {
  id: string;
  name: string;
  /** Sprint 7: always false. Wired in Sprint 8. */
  requiresWitness: boolean;
  requiresEvidenceTypes: string[];   // e.g. ['photo']
  allowOfflineSign: boolean;
  /** Per-gate override. When false (default), the signing user may not be the same as the operator. Sprint 8 enforcement. */
  allowSameOperatorDualSign?: boolean;
}

export interface StageDefinition {
  id: string;
  sequenceOrder: number;
  name: string;
  description?: string;
  checklistItems: ChecklistItemDefinition[];
  gates: GateDefinition[];
  allowOfflineSign: boolean;
}

// ── Definition (versioned) ───────────────────────────────────────────────────

export type ProcessWorkflowCategory =
  | 'line_clearance'
  | 'ipqa'
  | 'changeover'
  | 'batch_release'
  | string;

export interface ProcessWorkflowDefinition extends TenantScoped {
  id: string;
  code: string;                        // e.g. 'LC-TABLET-COMPRESSION'
  name: string;
  category: ProcessWorkflowCategory;
  description?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Immutable once frozenAt is set. Rows are never mutated after freeze. */
export interface ProcessWorkflowDefinitionVersion extends TenantScoped {
  id: string;
  definitionId: string;
  versionNumber: number;
  displayName: string;                 // 'LC-Tablet-Compression-v1'
  stages: StageDefinition[];           // stored as JSONB in DB
  /** null = draft (mutable); set once when version is activated. Never cleared. */
  frozenAt: Date | null;
  frozenBy?: string;
  createdBy: string;
  createdAt: Date;
}

// ── Instance (execution) types ───────────────────────────────────────────────

export type ProcessWorkflowStatus =
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'aborted';

export type StageStatus = 'pending' | 'in_progress' | 'completed' | 'rejected';

export type GateStatus = 'pending' | 'approved' | 'rejected';

export interface ChecklistResponse {
  itemDefinitionId: string;
  response: string | boolean | number;
  respondedBy: string;
  respondedAt: Date;
}

export interface GateInstance {
  gateDefinitionId: string;
  status: GateStatus;
  approvedBy?: string;
  approvedAt?: Date;
  /** References the regulated audit ledger row for this approval. */
  approvalAuditRowId?: string;
  rejectedBy?: string;
  rejectedAt?: Date;
  rejectionReason?: string;
}

export interface StageInstance {
  stageDefinitionId: string;
  status: StageStatus;
  startedAt?: Date;
  completedAt?: Date;
  checklistResponses: ChecklistResponse[];
  gates: GateInstance[];
  evidenceRecordIds: string[];
}

/** Aggregate root. The `stages` array is the in-memory projection. Persisted as JSONB. */
export interface ProcessWorkflowInstance extends TenantScoped {
  id: string;
  definitionVersionId: string;
  /** Most-specific Zone in the TopologyNode hierarchy. ADR-0017 anchor. */
  topologyNodeId?: string;
  /** ADR-0017 anchor — required for pharma LC records. */
  assetId?: string;
  batchId?: string;
  status: ProcessWorkflowStatus;
  startedBy: string;
  startedAt: Date;
  completedAt?: Date;
  currentStageId?: string;
  stages: StageInstance[];
  /** Operator freetext notes. Preserved verbatim — human narrative per ADR-0001 Principle F. */
  operatorNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ── Batch stub (GxP aggregate — separate from ProductionRun/OEE) ─────────────

export type BatchStatus =
  | 'planned'
  | 'in_clearance'
  | 'cleared'
  | 'in_production'
  | 'completed'
  | 'rejected';

export interface Batch extends TenantScoped {
  id: string;
  batchNumber: string;                 // manufacturer's batch number
  productCode: string;
  productName?: string;
  status: BatchStatus;
  targetQuantity?: number;
  actualQuantity?: number;
  unitOfMeasure?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Many-to-many: a batch may span multiple assets (tablet press + coater, etc.). */
export interface BatchAssetLink extends TenantScoped {
  id: string;
  batchId: string;
  assetId: string;
  linkedAt: Date;
  linkedBy: string;
}

// ── Line Clearance aggregate (Wave 2, referenced early for type safety) ───────

export type LineClearanceStatus = 'in_progress' | 'completed' | 'rejected';

export interface LineClearanceRecord extends TenantScoped {
  id: string;
  processWorkflowInstanceId: string;
  batchId?: string;
  /** Most-specific Zone node. ADR-0017 anchor. */
  topologyNodeId?: string;
  /** ADR-0017 anchor. */
  assetId?: string;
  status: LineClearanceStatus;
  startedAt: Date;
  completedAt?: Date;
  operatorUserId: string;
  operatorNotes?: string;
  qaRemarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ── Observability context threaded through every engine call ─────────────────

export interface ObservabilityContext {
  /** Unique request ID from the HTTP layer. */
  requestId?: string;
  /** End-to-end trace correlation ID. */
  correlationId: string;
  traceId?: string;
  /**
   * Server-assigned time. This is the legal record time per ADR-0001 Decision 10.
   * Callers MUST set this to server clock — never to device clock.
   */
  trustedOccurredAt: Date;
  /**
   * Device clock from request header. Retained for forensic / drift detection only.
   * NOT used for ordering, audit, or legal record purposes.
   */
  deviceOccurredAt?: Date;
  /** userId of the actor performing the operation. */
  actorId: string;
}

// ── Additional metadata for engine operations ────────────────────────────────

export interface DefinitionOverlay {
  /** Free-form admin metadata overlay. Leaves only — does not change gate logic. */
  [key: string]: JsonObject;
}
