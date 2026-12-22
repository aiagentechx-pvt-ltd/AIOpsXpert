export * from './regulated-ledger';

import { AuditLog, ElectronicSignature, JsonObject } from '@aiopsxpert/domain';
// Ids are plain uuids, never createId('<prefix>'): the audit_log and electronic_signature tables store id as uuid.
import { Clock, createId, systemClock } from '@aiopsxpert/utils';
import { auditContent, computeAuditHash } from './hash-chain';

export * from './hash-chain';

export interface AuditContext {
  tenantId: string;
  performedBy: string;
  reason?: string;
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  now?: Date;
}

export interface RecordAuditInput {
  entityType: string;
  entityId: string;
  action: string;
  oldValue?: JsonObject;
  newValue?: JsonObject;
  context: AuditContext;
  /**
   * Hash of the prior AuditLog for the same (tenantId, entityType, entityId)
   * scope. Pass `null` for the first record in a chain. The persistence layer
   * is responsible for the lookup; the engine itself stays pure.
   */
  prevHash?: string | null;
}

export interface SignInput {
  tenantId: string;
  entityType: string;
  entityId: string;
  signedBy: string;
  meaning: string;
  now?: Date;
}

export interface ChainVerifyResult {
  valid: boolean;
  brokenAtId?: string;
  recordsChecked: number;
}

export class AuditEngine {
  private readonly auditLogs: AuditLog[] = [];
  private readonly signatures: ElectronicSignature[] = [];

  constructor(private readonly clock: Clock = systemClock) {}

  record(input: RecordAuditInput): AuditLog {
    const base: AuditLog = {
      id: createId(),
      tenantId: input.context.tenantId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      changes: { old: input.oldValue, new: input.newValue },
      userId: input.context.performedBy,
      timestamp: input.context.now ?? this.clock(),
      metadata: {
        reason: input.context.reason,
        requestId: input.context.requestId,
        correlationId: input.context.correlationId,
        traceId: input.context.traceId,
      },
      prevHash: input.prevHash ?? null,
      hash: '',
    };
    base.hash = computeAuditHash(base.prevHash ?? null, auditContent(base));

    this.auditLogs.push(base);
    return base;
  }

  sign(input: SignInput): ElectronicSignature {
    if (!input.meaning.trim()) {
      throw new Error('Electronic signature meaning is required');
    }

    const signature: ElectronicSignature = {
      id: createId(),
      tenantId: input.tenantId,
      entityType: input.entityType,
      entityId: input.entityId,
      userId: input.signedBy,
      signedAt: input.now ?? this.clock(),
      reason: input.meaning,
      signatureHash: 'placeholder-hash',
    };

    this.signatures.push(signature);
    return signature;
  }

  listAuditLogs(): AuditLog[] {
    return [...this.auditLogs];
  }

  listSignatures(): ElectronicSignature[] {
    return [...this.signatures];
  }
}

/**
 * Walks a chronologically-ordered chain of audit logs (oldest first) and
 * recomputes each hash to verify the chain has not been tampered with.
 *
 * The chain is scoped to a single (tenantId, entityType, entityId) tuple —
 * the caller is responsible for fetching that ordered slice.
 */
export function verifyAuditChain(logs: AuditLog[]): ChainVerifyResult {
  let prevHash: string | null = null;
  for (const log of logs) {
    const expectedPrev = prevHash;
    if ((log.prevHash ?? null) !== expectedPrev) {
      return { valid: false, brokenAtId: log.id, recordsChecked: logs.indexOf(log) + 1 };
    }
    const expectedHash = computeAuditHash(expectedPrev, auditContent(log));
    if (log.hash !== expectedHash) {
      return { valid: false, brokenAtId: log.id, recordsChecked: logs.indexOf(log) + 1 };
    }
    prevHash = log.hash ?? null;
  }
  return { valid: true, recordsChecked: logs.length };
}
