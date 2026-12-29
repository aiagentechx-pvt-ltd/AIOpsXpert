import { ApiRequestError } from '@aiopsxpert/api-client';
import type { OeeRecord } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { loadOeeSummary } from './oee-summary';

/** The API's answer, which the client types as the bare list. */
function answerWith(data?: OeeRecord[]): OeeRecord[] {
  return { success: true, data, intlCode: 'SUCCESS_OK' } as unknown as OeeRecord[];
}

describe('the OEE figures of the dashboard', () => {
  it.each([
    { failure: 'the API refuses it', request: () => Promise.reject(new ApiRequestError('Forbidden', 403)) },
    { failure: 'the API is down', request: () => Promise.reject(new TypeError('Failed to fetch')) },
    { failure: 'the answer has no data', request: async () => answerWith() },
  ])('#470 TC2 a failed request shows no machine: $failure', async ({ request }) => {
    expect(await loadOeeSummary(request())).toEqual({ state: 'loadFailed', records: [] });
  });

  it('#470 the machines are those the API sent', async () => {
    const press = { assetId: 'press', oee: 62 } as OeeRecord;

    expect(await loadOeeSummary(Promise.resolve(answerWith([press])))).toEqual({ state: 'ready', records: [press] });
  });
});
