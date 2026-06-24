import { describe, it, expect } from 'vitest';
import { computeBlobSha256, verifyBlobIntegrity } from './hash';

describe('evidence hash', () => {
  it('computes a 64-char hex SHA-256 digest', () => {
    const buf = Buffer.from('hello world');
    const hash = computeBlobSha256(buf);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is deterministic across calls', () => {
    const buf = Buffer.from('pharma evidence content');
    expect(computeBlobSha256(buf)).toBe(computeBlobSha256(buf));
  });

  it('different content produces different hash', () => {
    const a = computeBlobSha256(Buffer.from('batch-A'));
    const b = computeBlobSha256(Buffer.from('batch-B'));
    expect(a).not.toBe(b);
  });

  it('verifyBlobIntegrity returns true for matching hash', () => {
    const buf = Buffer.from('evidence photo bytes');
    const hash = computeBlobSha256(buf);
    expect(verifyBlobIntegrity({ blobSha256: hash }, buf)).toBe(true);
  });

  it('verifyBlobIntegrity returns false for tampered blob', () => {
    const original = Buffer.from('original evidence');
    const hash = computeBlobSha256(original);
    const tampered = Buffer.from('tampered content!!');
    expect(verifyBlobIntegrity({ blobSha256: hash }, tampered)).toBe(false);
  });

  it('empty buffer produces a valid hash', () => {
    const hash = computeBlobSha256(Buffer.alloc(0));
    expect(hash).toHaveLength(64);
    expect(verifyBlobIntegrity({ blobSha256: hash }, Buffer.alloc(0))).toBe(true);
  });
});
