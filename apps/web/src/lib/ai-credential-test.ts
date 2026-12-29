import type { TestCredentialResult } from '@aiopsxpert/api-client';

/** Runs the test of a provider key. A request that fails becomes a failed test, so the caller always gets a result. */
export async function runCredentialTest(sendTest: () => Promise<TestCredentialResult>): Promise<TestCredentialResult> {
  try {
    return await sendTest();
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : '';
    return { ok: false, error: message || 'Failed to test the key' };
  }
}
