import { createHash } from 'crypto';
import { SignatureChallenge, SignatureCompletion, GateApproval, GateAuditChain } from './types';

function sha256(value: unknown): string {
  const h = createHash('sha256');
  h.update(stableJson(value));
  return h.digest('hex');
}

function stableJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(sortKeys);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return Object.keys(obj).sort().reduce<Record<string, unknown>>((acc, k) => {
      const v = obj[k];
      if (v !== undefined) acc[k] = sortKeys(v);
      return acc;
    }, {});
  }
  return value;
}

/**
 * Compose the three-step audit chain hash for a single gate signing sequence.
 *
 * Chain: challenge → completion → approval.
 * Each step hashes canonical JSON of its event independently.
 * The final chainHash ties all three together.
 *
 * This is stored on the GateApproval record so any auditor can verify
 * the identity-verification chain without needing a separate table join.
 */
export function composeAuditChain(
  challenge: SignatureChallenge,
  completion: SignatureCompletion,
  approval: GateApproval,
): GateAuditChain {
  if (challenge.id !== completion.challengeId) {
    throw new Error(
      `composeAuditChain: completion.challengeId (${completion.challengeId}) does not match challenge.id (${challenge.id})`,
    );
  }
  if (challenge.id !== approval.signatureChallengeId) {
    throw new Error(
      `composeAuditChain: approval.signatureChallengeId (${approval.signatureChallengeId}) does not match challenge.id (${challenge.id})`,
    );
  }

  const challengeHash = sha256(challenge);
  const completionHash = sha256(completion);
  const approvalHash = sha256(approval);

  const chainHash = createHash('sha256')
    .update(challengeHash)
    .update(completionHash)
    .update(approvalHash)
    .digest('hex');

  return { challengeHash, completionHash, approvalHash, chainHash };
}
