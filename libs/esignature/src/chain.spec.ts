import { describe, expect, it } from 'vitest';
import { composeAuditChain } from './chain';
import type { SignatureChallenge, SignatureCompletion, GateApproval } from './types';

const challenge: SignatureChallenge = {
  id: 'ch-1',
  tenantId: 't1',
  instanceId: 'inst-1',
  stageId: 'stage-1',
  gateId: 'gate-1',
  userId: 'user-1',
  method: '2fa_totp',
  issuedAt: new Date('2026-01-01T00:00:00Z'),
  expiresAt: new Date('2026-01-01T00:05:00Z'),
};

const completion: SignatureCompletion = {
  challengeId: 'ch-1',
  tenantId: 't1',
  instanceId: 'inst-1',
  stageId: 'stage-1',
  gateId: 'gate-1',
  userId: 'user-1',
  method: '2fa_totp',
  completedAt: new Date('2026-01-01T00:02:00Z'),
};

const approval: GateApproval = {
  id: 'appr-1',
  tenantId: 't1',
  instanceId: 'inst-1',
  stageId: 'stage-1',
  gateId: 'gate-1',
  approvedBy: 'user-1',
  witnessId: null,
  approvedAt: new Date('2026-01-01T00:02:30Z'),
  definitionVersionId: 'v1',
  auditLedgerRowId: 'ledger-1',
  signatureChallengeId: 'ch-1',
};

describe('composeAuditChain', () => {
  it('returns four hex hash strings', () => {
    const chain = composeAuditChain(challenge, completion, approval);
    expect(chain.challengeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(chain.completionHash).toMatch(/^[0-9a-f]{64}$/);
    expect(chain.approvalHash).toMatch(/^[0-9a-f]{64}$/);
    expect(chain.chainHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is deterministic — same inputs produce the same hashes', () => {
    const a = composeAuditChain(challenge, completion, approval);
    const b = composeAuditChain(challenge, completion, approval);
    expect(a.challengeHash).toBe(b.challengeHash);
    expect(a.chainHash).toBe(b.chainHash);
  });

  it('chain hash changes when the completion changes', () => {
    const original = composeAuditChain(challenge, completion, approval);
    const modified = composeAuditChain(
      challenge,
      { ...completion, completedAt: new Date('2026-01-01T00:03:00Z') },
      approval,
    );
    expect(original.chainHash).not.toBe(modified.chainHash);
  });

  it('throws when completion.challengeId does not match challenge.id', () => {
    expect(() =>
      composeAuditChain(challenge, { ...completion, challengeId: 'ch-999' }, approval),
    ).toThrow('composeAuditChain');
  });

  it('throws when approval.signatureChallengeId does not match challenge.id', () => {
    expect(() =>
      composeAuditChain(challenge, completion, { ...approval, signatureChallengeId: 'ch-999' }),
    ).toThrow('composeAuditChain');
  });
});
