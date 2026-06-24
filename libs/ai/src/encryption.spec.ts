import { describe, it, expect } from 'vitest';
import { randomBytes } from 'crypto';
import { EnvKmsClient, EnvelopeCipher, openCipher } from './encryption';

describe('EnvKmsClient', () => {
  const kekBase64 = randomBytes(32).toString('base64');

  it('rejects a KEK that does not decode to 32 bytes', () => {
    expect(() => new EnvKmsClient(Buffer.from('short').toString('base64'))).toThrow(/32 bytes/);
  });

  it('round-trips a wrapped DEK back to the original plaintext', async () => {
    const kms = new EnvKmsClient(kekBase64);
    const { plaintextDek, wrappedDek } = await kms.generateDek();
    expect(plaintextDek.length).toBe(32);
    expect(wrappedDek).not.toEqual(plaintextDek);
    const unwrapped = await kms.unwrapDek(wrappedDek);
    expect(unwrapped).toEqual(plaintextDek);
  });

  it('generates different DEKs on each call', async () => {
    const kms = new EnvKmsClient(kekBase64);
    const a = await kms.generateDek();
    const b = await kms.generateDek();
    expect(a.plaintextDek).not.toEqual(b.plaintextDek);
    expect(a.wrappedDek).not.toEqual(b.wrappedDek);
  });
});

describe('EnvelopeCipher', () => {
  it('encrypts and decrypts a string round-trip', async () => {
    const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
    const { wrappedDek } = await kms.generateDek();
    const cipher = await openCipher(kms, wrappedDek);
    const plaintext = 'sk-anthropic-abcd1234-very-secret';
    const ct = cipher.encrypt(plaintext);
    expect(ct).not.toEqual(Buffer.from(plaintext, 'utf8'));
    expect(cipher.decryptToString(ct)).toBe(plaintext);
  });

  it('produces different ciphertexts for the same plaintext (IV randomness)', async () => {
    const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
    const { wrappedDek } = await kms.generateDek();
    const cipher = await openCipher(kms, wrappedDek);
    const a = cipher.encrypt('same value');
    const b = cipher.encrypt('same value');
    expect(a).not.toEqual(b);
    expect(cipher.decryptToString(a)).toBe('same value');
    expect(cipher.decryptToString(b)).toBe('same value');
  });

  it('rejects tampered ciphertext via the GCM auth tag', async () => {
    const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
    const { wrappedDek } = await kms.generateDek();
    const cipher = await openCipher(kms, wrappedDek);
    const ct = cipher.encrypt('original');
    // Flip the last byte of the ciphertext body
    ct[ct.length - 1] ^= 0xff;
    expect(() => cipher.decryptToString(ct)).toThrow();
  });
});
