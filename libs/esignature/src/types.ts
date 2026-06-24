/**
 * E-signature types for regulated process workflow gates.
 *
 * ADR-0001 Decision 6: identity verification is a SEPARATE audit event from approval.
 * Flow: SignatureChallenge issued → operator proves identity → SignatureCompletion recorded
 *       → GateApproval recorded (separate causationId links completion to approval).
 *
 * Sprint 7: single-signer only (requiresWitness = false).
 * Sprint 8: witness flow (dual-signature) wired.
 */

export type SignatureMethod = '2fa_totp' | '2fa_sms' | 'password';

/** Issued when an operator requests to sign a gate. Short-lived (5 min TTL). */
export interface SignatureChallenge {
  id: string;                    // challengeId — referenced in SignatureCompletion + GateApproval
  tenantId: string;
  instanceId: string;
  stageId: string;
  gateId: string;
  userId: string;
  method: SignatureMethod;
  issuedAt: Date;
  expiresAt: Date;               // issuedAt + 5 min
}

/**
 * Recorded when the operator successfully proves identity.
 * This is the identity-verification event — not the approval event.
 * causationId on GateApproval must reference the SignatureCompleted event id.
 */
export interface SignatureCompletion {
  challengeId: string;
  tenantId: string;
  instanceId: string;
  stageId: string;
  gateId: string;
  userId: string;
  method: SignatureMethod;
  completedAt: Date;
}

/** Recorded after identity is verified — the approval decision itself. */
export interface GateApproval {
  id: string;
  tenantId: string;
  instanceId: string;
  stageId: string;
  gateId: string;
  approvedBy: string;
  /** witnessId is null in Sprint 7. Required in Sprint 8 when requiresWitness = true. */
  witnessId: string | null;
  approvedAt: Date;
  definitionVersionId: string;
  /** Audit ledger row ID that records this approval in the append-only chain. */
  auditLedgerRowId: string;
  /** Links back to the identity event (SignatureCompleted.challengeId). */
  signatureChallengeId: string;
}

/** Composite audit chain hash for a single gate sign + approve sequence. */
export interface GateAuditChain {
  challengeHash: string;         // SHA-256 of canonical(challenge)
  completionHash: string;        // SHA-256 of canonical(completion)
  approvalHash: string;          // SHA-256 of canonical(approval)
  /** Final chain hash: SHA-256(challengeHash + completionHash + approvalHash). */
  chainHash: string;
}
