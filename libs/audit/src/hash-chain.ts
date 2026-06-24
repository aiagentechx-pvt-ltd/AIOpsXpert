import { createHash } from 'crypto';

/**
 * Deterministic JSON serialization for hashing.
 *
 * Keys are sorted at every nesting level. Dates are emitted as ISO strings.
 * `undefined` values are dropped (same as JSON.stringify). The output is
 * stable across Node versions and machine byte order — two equal objects
 * produce byte-identical strings.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function normalize(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const out: Record<string, unknown> = {};
    for (const k of keys) {
      const v = obj[k];
      if (v === undefined) continue;
      out[k] = normalize(v);
    }
    return out;
  }
  return value;
}

/**
 * Compute the audit-log hash. `prevHash` is the hash of the previous record
 * for the same (tenantId, entityType, entityId) scope, or null on the first
 * record in the chain.
 */
export function computeAuditHash(prevHash: string | null, content: unknown): string {
  const h = createHash('sha256');
  h.update(prevHash ?? '');
  h.update('\n');
  h.update(canonicalJson(content));
  return h.digest('hex');
}

/**
 * Extract the canonical content portion of an audit log for hashing.
 * Excludes the hash fields themselves and any volatile metadata.
 */
export function auditContent(log: {
  id: string;
  tenantId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  changes: unknown;
  timestamp: Date | string;
}): Record<string, unknown> {
  return {
    id: log.id,
    tenantId: log.tenantId,
    userId: log.userId,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    changes: log.changes,
    timestamp: log.timestamp,
  };
}
