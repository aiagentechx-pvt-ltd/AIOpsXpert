import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import { AuditEngine, computeAuditHash, auditContent, verifyAuditChain } from './index';

describe('AuditEngine', () => {
  it('records traceable audit log entries', () => {
    const engine = new AuditEngine(() => new Date('2026-04-30T10:00:00.000Z'));
    const log = engine.record({
      entityType: 'WORK_ORDER',
      entityId: 'wo_1',
      action: 'STATUS_CHANGED',
      oldValue: { status: 'assigned' },
      newValue: { status: 'in_progress' },
      context: {
        tenantId: 'tenant_a',
        performedBy: 'u_1',
        reason: 'Started repair',
        correlationId: 'corr_1',
      },
    });

    expect(log.metadata?.correlationId).toBe('corr_1');
    expect(engine.listAuditLogs()).toHaveLength(1);
    expect(log.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(log.prevHash).toBeNull();
  });

  it('chains hashes across sequential records for the same scope', () => {
    const engine = new AuditEngine(() => new Date('2026-04-30T10:00:00.000Z'));
    const first = engine.record({
      entityType: 'WORK_ORDER',
      entityId: 'wo_1',
      action: 'CREATED',
      context: { tenantId: 't', performedBy: 'u' },
    });
    const second = engine.record({
      entityType: 'WORK_ORDER',
      entityId: 'wo_1',
      action: 'STATUS_CHANGED',
      prevHash: first.hash ?? null,
      context: { tenantId: 't', performedBy: 'u' },
    });

    expect(second.prevHash).toBe(first.hash);
    expect(second.hash).not.toBe(first.hash);

    const result = verifyAuditChain([first, second]);
    expect(result.valid).toBe(true);
    expect(result.recordsChecked).toBe(2);
  });

  it('verifyAuditChain detects a tampered record', () => {
    const engine = new AuditEngine(() => new Date('2026-04-30T10:00:00.000Z'));
    const a = engine.record({
      entityType: 'WORK_ORDER',
      entityId: 'wo_2',
      action: 'CREATED',
      context: { tenantId: 't', performedBy: 'u' },
    });
    const b = engine.record({
      entityType: 'WORK_ORDER',
      entityId: 'wo_2',
      action: 'STATUS_CHANGED',
      prevHash: a.hash ?? null,
      context: { tenantId: 't', performedBy: 'u' },
    });

    // Tamper: rewrite the action on `a` without recomputing its hash.
    (a as { action: string }).action = 'DELETED';

    const result = verifyAuditChain([a, b]);
    expect(result.valid).toBe(false);
    expect(result.brokenAtId).toBe(a.id);
  });

  it('canonicalJson is order-stable so hashes are deterministic', () => {
    const content = auditContent({
      id: 'a',
      tenantId: 't',
      userId: 'u',
      action: 'X',
      entityType: 'E',
      entityId: 'eid',
      changes: { b: 1, a: 2 },
      timestamp: new Date('2026-01-01T00:00:00Z'),
    });
    const same = auditContent({
      id: 'a',
      tenantId: 't',
      userId: 'u',
      action: 'X',
      entityType: 'E',
      entityId: 'eid',
      changes: { a: 2, b: 1 },
      timestamp: new Date('2026-01-01T00:00:00Z'),
    });
    expect(computeAuditHash(null, content)).toBe(computeAuditHash(null, same));
  });

  it('#153 TC1 audit rows and signatures get uuid ids', () => {
    const engine = new AuditEngine(() => new Date('2026-04-30T10:00:00.000Z'));

    const log = engine.record({
      entityType: 'WORK_ORDER',
      entityId: 'wo_1',
      action: 'CREATED',
      context: { tenantId: 't', performedBy: 'u' },
    });
    const signature = engine.sign({
      tenantId: 't',
      entityType: 'WORK_ORDER',
      entityId: 'wo_1',
      signedBy: 'u',
      meaning: 'Approved the repair',
    });

    expect(isUuid(log.id)).toBe(true);
    expect(isUuid(signature.id)).toBe(true);
  });
});
