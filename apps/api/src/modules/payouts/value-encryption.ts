import { EnvelopeCipher, KmsClient, openCipher } from '@aiopsxpert/ai';
import { EncryptedValue } from '@aiopsxpert/domain';

/**
 * Each value gets a data key of its own, unlike the AI keys, which share one key per tenant: a removed account loses
 * its key secret while its webhook secret stays readable. The wrapped key is returned with the value, so any process
 * with the same master key can read it.
 */
export async function encryptValue(kms: KmsClient, text: string): Promise<EncryptedValue> {
  const { plaintextDek, wrappedDek } = await kms.generateDek();
  return { ciphertext: new EnvelopeCipher(plaintextDek).encrypt(text), wrappedKey: wrappedDek };
}

export async function decryptValue(kms: KmsClient, value: EncryptedValue): Promise<string> {
  const cipher = await openCipher(kms, value.wrappedKey);
  return cipher.decryptToString(value.ciphertext);
}
