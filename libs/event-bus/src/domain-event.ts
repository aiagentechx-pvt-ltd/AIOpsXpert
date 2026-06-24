import { JsonObject } from '@aiopsxpert/domain';

/**
 * Typed domain-event envelope per ADR-0001 Decision 5 + ADR-0007.
 *
 * Rules:
 * - `trustedOccurredAt` is set by the server. Never accept device clock here.
 * - `causationId` is the ID of the command / event that caused this event.
 * - `correlationId` ties together an entire user-facing operation across services.
 * - `sourceActor` is the authenticated userId, never a system alias.
 * - All five ADR-0007 trace fields (requestId, correlationId, traceId, tenantId, actorId)
 *   must be present on every event that writes to the regulated audit ledger.
 */
export interface DomainEvent<T = JsonObject> {
  /** Globally unique event ID. Use createId('devt'). */
  id: string;
  tenantId: string;
  eventType: string;
  sourceModule: string;        // 'process-workflow' | 'evidence' | 'batch' etc.
  sourceActor: string;         // authenticated userId
  /** ID of the command or upstream event that caused this event. */
  causationId: string;
  correlationId: string;
  requestId?: string;
  traceId?: string;
  /**
   * Server-assigned time — the legal record time.
   * ADR-0001 Decision 10: trustedOccurredAt = serverOccurredAt.
   */
  trustedOccurredAt: Date;
  /**
   * Device clock as reported by the client. Forensic / drift-detection only.
   * Never used for ordering or legal records.
   */
  deviceOccurredAt?: Date;
  payload: T;
  /** Semver for consumer versioning. Default '1.0.0'. */
  eventVersion: string;
}

// ── LC / Regulated Process Workflow event payload types ──────────────────────

export interface ProcessWorkflowInstanceStartedPayload {
  instanceId: string;
  definitionVersionId: string;
  topologyNodeId?: string;
  assetId?: string;
  batchId?: string;
  startedBy: string;
  firstStageId: string;
}

export interface StageAdvancedPayload {
  instanceId: string;
  fromStageId: string;
  toStageId?: string;          // undefined = final stage completed
  advancedBy: string;
  instanceStatus: string;
}

export interface GateApprovedPayload {
  instanceId: string;
  stageId: string;
  gateId: string;
  approvedBy: string;
  witnessId?: string;
  /** Links back to the SignatureCompleted event for the identity chain. */
  signatureCompletedEventId: string;
  auditLedgerRowId: string;
}

export interface GateRejectedPayload {
  instanceId: string;
  stageId: string;
  gateId: string;
  rejectedBy: string;
  reason: string;
  auditLedgerRowId: string;
}

/**
 * Identity-verification challenge issued — separate event from approval.
 * ADR-0001 Decision 6: identity verification is a distinct audit event.
 */
export interface SignatureChallengedPayload {
  instanceId: string;
  stageId: string;
  gateId: string;
  userId: string;
  challengeId: string;
  method: '2fa_totp' | '2fa_sms' | 'password';
  expiresAt: Date;
}

/** Identity-verification completed successfully. Precedes GateApproved. */
export interface SignatureCompletedPayload {
  instanceId: string;
  stageId: string;
  gateId: string;
  userId: string;
  challengeId: string;
  method: '2fa_totp' | '2fa_sms' | 'password';
}

export interface EvidenceRecordedPayload {
  instanceId: string;
  stageId: string;
  evidenceRecordId: string;
  blobSha256: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
}

export interface BatchCreatedPayload {
  batchId: string;
  batchNumber: string;
  productCode: string;
  assetIds: string[];
  createdBy: string;
}

export interface ChecklistItemRespondedPayload {
  instanceId: string;
  stageId: string;
  itemId: string;
  respondedBy: string;
}

// ── Regulated event type constants ───────────────────────────────────────────

export const RegulatedEventType = {
  ProcessWorkflowInstanceStarted: 'ProcessWorkflowInstanceStarted',
  StageAdvanced: 'StageAdvanced',
  GateApproved: 'GateApproved',
  GateRejected: 'GateRejected',
  SignatureChallenged: 'SignatureChallenged',
  SignatureCompleted: 'SignatureCompleted',
  EvidenceRecorded: 'EvidenceRecorded',
  BatchCreated: 'BatchCreated',
  ChecklistItemResponded: 'ChecklistItemResponded',
} as const;

export type RegulatedEventTypeValue = typeof RegulatedEventType[keyof typeof RegulatedEventType];
