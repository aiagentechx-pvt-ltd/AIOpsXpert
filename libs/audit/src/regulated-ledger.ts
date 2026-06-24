import { createHash } from 'crypto';
import { RegulatedAuditLedgerRow, RegulatedAuditChainVerifyResult } from '@aiopsxpert/domain';
import { canonicalJson } from './hash-chain';

/**
 * Extract the canonical content fields from a regulated ledger row for hashing.
 * Excludes prevHash and rowHash themselves to avoid circular dependency.
 */
function regulatedRowContent(row: Omit<RegulatedAuditLedgerRow, 'id' | 'rowHash'>): Record<string, unknown> {
  return {
    tenantId: row.tenantId,
    aggregateType: row.aggregateType,
    aggregateId: row.aggregateId,
    sequence: row.sequence,
    eventType: row.eventType,
    eventId: row.eventId,
    actorId: row.actorId,
    actionDetail: row.actionDetail,
    trustedOccurredAt: row.trustedOccurredAt,
    correlationId: row.correlationId ?? null,
    requestId: row.requestId ?? null,
  };
}

/**
 * Compute the rowHash for a regulated audit ledger row.
 * SHA-256(prevHash + '\n' + canonical-JSON(content))
 */
export function computeRegulatedRowHash(
  prevHash: string | null,
  row: Omit<RegulatedAuditLedgerRow, 'id' | 'rowHash'>,
): string {
  const h = createHash('sha256');
  h.update(prevHash ?? '');
  h.update('\n');
  h.update(canonicalJson(regulatedRowContent(row)));
  return h.digest('hex');
}

/**
 * Verify the chain-of-custody hash chain for a single aggregate's ledger rows.
 *
 * Rows must be passed in ascending sequence order (oldest first).
 * Returns valid=false and the broken row's id + sequence on first mismatch.
 */
export function verifyRegulatedChain(rows: RegulatedAuditLedgerRow[]): RegulatedAuditChainVerifyResult {
  let prevHash: string | null = null;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];

    if ((row.prevHash ?? null) !== prevHash) {
      return {
        valid: false,
        brokenAtId: row.id,
        brokenAtSequence: row.sequence,
        recordsChecked: i + 1,
      };
    }

    const expectedHash = computeRegulatedRowHash(prevHash, row);
    if (row.rowHash !== expectedHash) {
      return {
        valid: false,
        brokenAtId: row.id,
        brokenAtSequence: row.sequence,
        recordsChecked: i + 1,
      };
    }

    prevHash = row.rowHash;
  }

  return { valid: true, recordsChecked: rows.length };
}
