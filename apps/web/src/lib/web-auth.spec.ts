import { afterEach, describe, expect, it, vi } from 'vitest';
import { BaseApiClient } from '@aiopsxpert/api-client';
import * as api from './api';

/** Fewer would mean that this spec no longer finds the clients. */
const FEWEST_CLIENTS = 30;

const sharedClients = Object.values(api).filter((shared) => shared instanceof BaseApiClient);

/** Sends one request through every shared client and returns the headers of each. */
async function sendThroughEveryClient(): Promise<Headers[]> {
  const fetchFromApi = vi.fn<typeof fetch>().mockImplementation(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetchFromApi);
  await Promise.all(sharedClients.map((client) => client.get('/anything')));
  return fetchFromApi.mock.calls.map(([, request]) => new Headers(request?.headers));
}

describe('the sign-in of the shared API clients', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('#372 TC1 no client keeps the sign-in after it is cleared', async () => {
    api.setWebAuth('tenant-a', 'token-a');
    api.clearWebAuth();

    const sent = await sendThroughEveryClient();

    expect(sent.length).toBeGreaterThan(FEWEST_CLIENTS);
    sent.forEach((headers) => {
      expect(headers.has('Authorization')).toBe(false);
      expect(headers.get('x-tenant-id')).toBe('');
    });
  });

  it('#372 TC2 a new sign-in replaces the cleared one', async () => {
    api.setWebAuth('tenant-a', 'token-a');
    api.clearWebAuth();
    api.setWebAuth('tenant-b', 'token-b');

    const sent = await sendThroughEveryClient();

    sent.forEach((headers) => {
      expect(headers.get('Authorization')).toBe('Bearer token-b');
      expect(headers.get('x-tenant-id')).toBe('tenant-b');
    });
  });
});
