import { describe, it, expect } from 'vitest';
import { computeRegulatedRowHash, verifyRegulatedChain } from './regulated-ledger';
import { RegulatedAuditLedgerRow } from '@aiopsxpert/domain';

const TENANT = 'tenant_audit_test';

function makeRow(
  overrides: Partial<RegulatedAuditLedgerRow> & { prevHash: string | null; sequence: number },
): RegulatedAuditLedgerRow {
  const base = {
    id: `row_${overrides.sequence}`,
    tenantId: TENANT,
    aggregateType: 'ProcessWorkflowInstance',
    aggregateId: 'inst_001',
    eventType: 'ProcessWorkflowInstanceStarted',
    eventId: `evt_${overrides.sequence}`,
    actorId: 'user_op_001',
    actionDetail: { step: overrides.sequence },
    correlationId: 'corr_001',
    requestId: 'req_001',
    trustedOccurredAt: new Date('2026-05-27T10:00:00Z'),
    rowHash: '',
    ...overrides,
  };
  base.rowHash = computeRegulatedRowHash(base.prevHash, base);
  return base as RegulatedAuditLedgerRow;
}

describe('regulated audit chain', () => {
  it('builds and verifies a 5-row chain', () => {
    const rows: RegulatedAuditLedgerRow[] = [];
    let prevHash: string | null = null;

    for (let i = 0; i < 5; i++) {
      const row = makeRow({ sequence: i, prevHash });
      rows.push(row);
      prevHash = row.rowHash;
    }

    const result = verifyRegulatedChain(rows);
    expect(result.valid).toBe(true);
    expect(result.recordsChecked).toBe(5);
  });

  it('detects tampered rowHash on row 3', () => {
    const rows: RegulatedAuditLedgerRow[] = [];
    let prevHash: string | null = null;

    for (let i = 0; i < 5; i++) {
      const row = makeRow({ sequence: i, prevHash });
      rows.push(row);
      prevHash = row.rowHash;
    }

    // Tamper row 3 hash
    rows[3] = { ...rows[3], rowHash: 'deadbeef00000000000000000000000000000000000000000000000000000000' };

    const result = verifyRegulatedChain(rows);
    expect(result.valid).toBe(false);
    expect(result.brokenAtId).toBe('row_3');
    expect(result.brokenAtSequence).toBe(3);
    expect(result.recordsChecked).toBe(4);
  });

  it('detects broken prevHash link on row 2', () => {
    const rows: RegulatedAuditLedgerRow[] = [];
    let prevHash: string | null = null;

    for (let i = 0; i < 5; i++) {
      const row = makeRow({ sequence: i, prevHash });
      rows.push(row);
      prevHash = row.rowHash;
    }

    // Break the prevHash link at row 2
    rows[2] = { ...rows[2], prevHash: 'wronghash00000000000000000000000000000000000000000000000000000000' };

    const result = verifyRegulatedChain(rows);
    expect(result.valid).toBe(false);
    expect(result.brokenAtId).toBe('row_2');
    expect(result.recordsChecked).toBe(3);
  });

  it('empty chain is valid', () => {
    const result = verifyRegulatedChain([]);
    expect(result.valid).toBe(true);
    expect(result.recordsChecked).toBe(0);
  });

  it('single row with null prevHash is valid', () => {
    const row = makeRow({ sequence: 0, prevHash: null });
    const result = verifyRegulatedChain([row]);
    expect(result.valid).toBe(true);
    expect(result.recordsChecked).toBe(1);
  });

  it('computeRegulatedRowHash is deterministic across calls', () => {
    const row = makeRow({ sequence: 0, prevHash: null });
    const h1 = computeRegulatedRowHash(null, row);
    const h2 = computeRegulatedRowHash(null, row);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });
});
