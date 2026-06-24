import { createHash } from 'crypto';
import { EvidenceRecord } from '@aiopsxpert/domain';

/**
 * Compute a SHA-256 hex digest over raw blob bytes.
 * Called client-side before upload AND server-side on receipt.
 */
export function computeBlobSha256(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Re-verify that a retrieved blob matches the hash stored on the EvidenceRecord.
 * Returns false if the blob has been tampered with since upload.
 * On false, the caller must quarantine the record — never silently serve it.
 */
export function verifyBlobIntegrity(record: Pick<EvidenceRecord, 'blobSha256'>, fetchedBuffer: Buffer): boolean {
  const actual = computeBlobSha256(fetchedBuffer);
  return actual === record.blobSha256;
}
