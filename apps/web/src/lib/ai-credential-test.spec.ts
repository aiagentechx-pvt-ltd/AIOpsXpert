import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import { runCredentialTest } from './ai-credential-test';

describe('runCredentialTest', () => {
  it('#305 TC1 a failed request becomes a failed test with its message', async () => {
    const refused = new ApiRequestError('Credential not found', 404, 'ERROR_NOT_FOUND');

    await expect(runCredentialTest(() => Promise.reject(refused))).resolves.toEqual({
      ok: false,
      error: 'Credential not found',
    });
  });

  it.each([{ failure: new Error('') }, { failure: 'connection lost' }])(
    '#305 TC2 a failure without a message gets a general text: $failure',
    async ({ failure }) => {
      await expect(runCredentialTest(() => Promise.reject(failure))).resolves.toEqual({
        ok: false,
        error: 'Failed to test the key',
      });
    },
  );

  it.each([{ answer: { ok: true, latencyMs: 420 } }, { answer: { ok: false, error: 'Invalid API key' } }])(
    '#305 TC3 the answer of the API is passed on unchanged: $answer',
    async ({ answer }) => {
      await expect(runCredentialTest(() => Promise.resolve(answer))).resolves.toBe(answer);
    },
  );
});
