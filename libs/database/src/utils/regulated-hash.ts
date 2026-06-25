import { createHash } from 'crypto';
import { RegulatedAuditLedgerRow } from '@aiopsxpert/domain';

function canonicalJson(value: unknown): string {
  return JSON.stringify(normalizeForHash(value));
}

function normalizeForHash(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalizeForHash);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const out: Record<string, unknown> = {};
    for (const k of keys) {
      const v = obj[k];
      if (v === undefined) continue;
      out[k] = normalizeForHash(v);
    }
    return out;
  }
  return value;
}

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
