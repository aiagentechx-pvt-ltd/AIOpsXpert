import { TenantScoped, JsonObject } from './interfaces';

/**
 * One immutable row in the regulated audit ledger.
 *
 * Append-only: no UPDATE, no DELETE, no TRUNCATE (ADR-0001 Decision 4).
 * Each row's rowHash is SHA-256 over (prevHash || canonical-JSON(content)).
 * A broken prevHash chain indicates tampering.
 */
export interface RegulatedAuditLedgerRow extends TenantScoped {
  id: string;
  aggregateType: string;         // 'ProcessWorkflowInstance' | 'Batch' | 'LineClearanceRecord'
  aggregateId: string;
  sequence: number;              // monotonically increasing per (tenantId, aggregateType, aggregateId)
  eventType: string;             // mirrors the DomainEvent.eventType
  eventId: string;               // FK: DomainEvent.id that triggered this ledger row
  actorId: string;               // userId who performed the action
  actionDetail: JsonObject;      // snapshot of relevant fields at time of action
  prevHash: string | null;       // null only on the first row for this aggregate
  rowHash: string;               // SHA-256(prevHash + '\n' + canonical-JSON(content))
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  /** Server-assigned time. Legal record time per ADR-0001 Decision 10. */
  trustedOccurredAt: Date;
  /** Device time from request header. Forensic / drift detection only. */
  deviceOccurredAt?: Date;
}

/** Evidence record — one uploaded file attached to a workflow instance stage. */
export interface EvidenceRecord extends TenantScoped {
  id: string;
  instanceId: string;
  stageDefinitionId: string;
  /**
   * Blob storage key. Always prefixed with `tenants/<tenantId>/evidence/`
   * to enforce tenant isolation at the storage layer (ADR-0006).
   */
  blobKey: string;
  /**
   * SHA-256 hex digest of the raw blob bytes.
   * Computed client-side before upload, verified server-side on receipt
   * and again on retrieval (ADR-0001 Decision 11).
   */
  blobSha256: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: Date;
  /** Set after the server re-verifies the blob hash post-storage. */
  verifiedAt?: Date;
  /** Idempotency key (client-generated UUID). Prevents duplicate uploads on retry (ADR-0010). */
  idempotencyKey: string;
}

export interface RegulatedAuditChainVerifyResult {
  valid: boolean;
  brokenAtId?: string;
  brokenAtSequence?: number;
  recordsChecked: number;
}
