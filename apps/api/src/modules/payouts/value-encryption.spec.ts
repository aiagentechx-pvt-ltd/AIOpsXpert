import { randomBytes } from 'crypto';
import { describe, expect, it } from 'vitest';
import { EnvKmsClient } from '@aiopsxpert/ai';
import { decryptValue, encryptValue } from './value-encryption';

const MASTER_KEY = randomBytes(32).toString('base64');

describe('Value encryption', () => {
  it('#287 TC3 a new process reads a stored value', async () => {
    const stored = await encryptValue(new EnvKmsClient(MASTER_KEY), 'a-key-secret');

    expect(await decryptValue(new EnvKmsClient(MASTER_KEY), stored)).toBe('a-key-secret');
  });

  it('#287 TC3 another master key does not read a stored value', async () => {
    const stored = await encryptValue(new EnvKmsClient(MASTER_KEY), 'a-key-secret');
    const otherKms = new EnvKmsClient(randomBytes(32).toString('base64'));

    await expect(decryptValue(otherKms, stored)).rejects.toThrow();
  });

  it('#287 each value has a data key of its own', async () => {
    const kms = new EnvKmsClient(MASTER_KEY);
    const [first, second] = [await encryptValue(kms, 'same'), await encryptValue(kms, 'same')];

    const [firstKey, secondKey] = [await kms.unwrapDek(first.wrappedKey), await kms.unwrapDek(second.wrappedKey)];
    expect(firstKey.equals(secondKey)).toBe(false);
    expect(first.ciphertext.includes('same')).toBe(false);
  });
});
