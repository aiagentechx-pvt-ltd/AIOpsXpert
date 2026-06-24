/**
 * Envelope encryption for AI provider API keys.
 *
 * Why envelope (not single-key AES): a single environment-variable secret means key
 * rotation requires re-encrypting every row at once, and the blast radius of a leak is
 * every credential in the database. With envelope:
 *
 *   - The KMS holds a Key-Encryption-Key (KEK). The KEK NEVER leaves the KMS.
 *   - Each tenant has a Data-Encryption-Key (DEK). The DEK is wrapped by the KEK and
 *     stored on `tenant_config.dek_ciphertext`.
 *   - API keys are encrypted with the DEK using AES-256-GCM.
 *
 * Rotation: rotate the DEK by issuing a new one from KMS, then re-encrypting every
 * credential for that tenant in a single transaction. The KEK rotates yearly via
 * the KMS itself — the application code never touches the KEK.
 *
 * Pilot phase: `KmsClient.fromEnvironment()` uses a single AES key from
 * `AI_KMS_KEK_BASE64` to simulate the KMS — acceptable until SOC 2 audit (month 7).
 * Production: swap to `AwsKmsClient` or `HashicorpVaultKmsClient`. The `KmsClient`
 * interface is the seam — the rest of the system does not change.
 *
 * Required by SOC 2 CC6.1 (Logical Access) and ISO 27001 A.10.1.1.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const AES_KEY_LENGTH = 32; // 256-bit
const GCM_IV_LENGTH = 12;
const GCM_TAG_LENGTH = 16;

/** Wire format for AES-256-GCM ciphertext: IV (12) | TAG (16) | CIPHERTEXT */
function pack(iv: Buffer, tag: Buffer, ciphertext: Buffer): Buffer {
  return Buffer.concat([iv, tag, ciphertext]);
}

function unpack(blob: Buffer): { iv: Buffer; tag: Buffer; ciphertext: Buffer } {
  if (blob.length < GCM_IV_LENGTH + GCM_TAG_LENGTH + 1) {
    throw new Error('Ciphertext blob too short to contain IV + TAG + body');
  }
  const iv = blob.subarray(0, GCM_IV_LENGTH);
  const tag = blob.subarray(GCM_IV_LENGTH, GCM_IV_LENGTH + GCM_TAG_LENGTH);
  const ciphertext = blob.subarray(GCM_IV_LENGTH + GCM_TAG_LENGTH);
  return { iv, tag, ciphertext };
}

function aesGcmEncrypt(key: Buffer, plaintext: Buffer): Buffer {
  if (key.length !== AES_KEY_LENGTH) {
    throw new Error(`Expected ${AES_KEY_LENGTH}-byte AES key, got ${key.length} bytes`);
  }
  const iv = randomBytes(GCM_IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return pack(iv, tag, ct);
}

function aesGcmDecrypt(key: Buffer, blob: Buffer): Buffer {
  if (key.length !== AES_KEY_LENGTH) {
    throw new Error(`Expected ${AES_KEY_LENGTH}-byte AES key, got ${key.length} bytes`);
  }
  const { iv, tag, ciphertext } = unpack(blob);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Abstract KMS — the only contract the application code depends on. Implementations
 * range from a pilot env-var key to AWS KMS, GCP KMS, or HashiCorp Vault. Each
 * tenant's DEK is wrapped by a KEK managed by this interface.
 */
export interface KmsClient {
  /**
   * Generate a fresh 256-bit DEK and return both:
   *   - `plaintextDek` — used immediately for one encryption operation, then discarded.
   *   - `wrappedDek`   — persisted on `tenant_config.dek_ciphertext`.
   */
  generateDek(): Promise<{ plaintextDek: Buffer; wrappedDek: Buffer }>;

  /** Unwrap a previously-wrapped DEK. The plaintext DEK must NEVER be persisted. */
  unwrapDek(wrappedDek: Buffer): Promise<Buffer>;
}

/**
 * Pilot KMS — a single AES-256 key from `AI_KMS_KEK_BASE64`. The "wrap" operation is
 * itself AES-256-GCM with this single key. Acceptable for pilots but MUST be replaced
 * with a real KMS before SOC 2 audit.
 */
export class EnvKmsClient implements KmsClient {
  private readonly kek: Buffer;

  constructor(kekBase64: string) {
    this.kek = Buffer.from(kekBase64, 'base64');
    if (this.kek.length !== AES_KEY_LENGTH) {
      throw new Error('AI_KMS_KEK_BASE64 must decode to exactly 32 bytes (256 bits)');
    }
  }

  static fromEnvironment(): EnvKmsClient {
    const b64 = process.env.AI_KMS_KEK_BASE64;
    if (!b64) {
      throw new Error('AI_KMS_KEK_BASE64 is not set — required for AI credential encryption');
    }
    return new EnvKmsClient(b64);
  }

  /** Generate a 32-byte (256-bit) data encryption key and wrap it with the KEK. */
  async generateDek(): Promise<{ plaintextDek: Buffer; wrappedDek: Buffer }> {
    const plaintextDek = randomBytes(AES_KEY_LENGTH);
    const wrappedDek = aesGcmEncrypt(this.kek, plaintextDek);
    return { plaintextDek, wrappedDek };
  }

  async unwrapDek(wrappedDek: Buffer): Promise<Buffer> {
    return aesGcmDecrypt(this.kek, wrappedDek);
  }
}

/**
 * High-level encrypt/decrypt for credential payloads. The router asks for an
 * `EnvelopeCipher` bound to a tenant — under the hood we unwrap the DEK exactly once
 * per request and cache nothing, so a leaked process memory dump exposes at most one
 * tenant's DEK rather than all of them.
 */
export class EnvelopeCipher {
  constructor(private readonly dek: Buffer) {}

  encrypt(plaintext: string | Buffer): Buffer {
    const buf = typeof plaintext === 'string' ? Buffer.from(plaintext, 'utf8') : plaintext;
    return aesGcmEncrypt(this.dek, buf);
  }

  decryptToString(ciphertext: Buffer): string {
    return aesGcmDecrypt(this.dek, ciphertext).toString('utf8');
  }
}

/**
 * Convenience helper: open an `EnvelopeCipher` for a tenant in one call. The caller
 * is responsible for fetching `wrappedDek` from `tenant_config` — that lookup is
 * tenant-scoped at the repository layer.
 */
export async function openCipher(kms: KmsClient, wrappedDek: Buffer): Promise<EnvelopeCipher> {
  const dek = await kms.unwrapDek(wrappedDek);
  return new EnvelopeCipher(dek);
}
