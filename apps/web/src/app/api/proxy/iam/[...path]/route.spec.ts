import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';

const SESSION_COOKIES = ['mms_token', 'mms_tenant_id'];

function signOut() {
  const request = new NextRequest('http://localhost/api/proxy/iam/authentications/logout', {
    method: 'POST',
    headers: { cookie: 'mms_token=token-a; mms_tenant_id=tenant-a' },
    body: '{}',
  });
  return POST(request, { params: Promise.resolve({ path: ['authentications', 'logout'] }) });
}

/** The cookies the answer deletes, which it does by giving them a date in the past. */
function readDeletedCookies(response: Response): string[] {
  return response.headers
    .getSetCookie()
    .filter((cookie) => cookie.includes('Expires=Thu, 01 Jan 1970'))
    .map((cookie) => cookie.split('=')[0]);
}

/** Fails when its time is up, as the real `fetch` does. Without a time limit it never answers. */
function neverAnswers(_url: unknown, request?: RequestInit): Promise<Response> {
  return request?.signal?.aborted ? Promise.reject(request.signal.reason) : new Promise(() => {});
}

describe('signing out through the sign-in proxy', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('#372 TC3 the session cookies are deleted when the sign-in service cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    const response = await signOut();

    expect(response.status).toBe(502);
    expect(readDeletedCookies(response)).toEqual(SESSION_COOKIES);
  });

  it('#372 TC3 the session cookies are deleted when the sign-in service does not answer in time', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new DOMException('Too slow', 'TimeoutError')));
    vi.stubGlobal('fetch', neverAnswers);

    expect(readDeletedCookies(await signOut())).toEqual(SESSION_COOKIES);
  });

  it.each([
    ['with content', new Response('{"status":true}', { status: 200 })],
    ['without content', new Response(null, { status: 204 })],
    ['with an error', new Response('{"status":false}', { status: 500 })],
  ])('#372 TC3 the session cookies are deleted when the sign-in service answers %s', async (_, answer) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer));

    const response = await signOut();

    expect(response.status).toBe(answer.status);
    expect(readDeletedCookies(response)).toEqual(SESSION_COOKIES);
  });
});
