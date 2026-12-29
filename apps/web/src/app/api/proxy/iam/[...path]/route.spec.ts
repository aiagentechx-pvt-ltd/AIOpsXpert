import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readUserId } from '../../../../../lib/token-user';
import { GET, POST } from './route';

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

const SIGN_IN_ROUTES = ['login', 'otpValidationLogin'];
const EARLIER_COOKIES = 'mms_token=earlier-token; mms_tenant_id=earlier-tenant';

function signIn(route: string) {
  const request = new NextRequest(`http://localhost/api/proxy/iam/authentications/${route}`, {
    method: 'POST',
    headers: { cookie: EARLIER_COOKIES },
    body: '{}',
  });
  return POST(request, { params: Promise.resolve({ path: ['authentications', route] }) });
}

function answerSignIn(content: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(content), { status })));
}

function tokenWith(claims: Record<string, unknown>): string {
  return `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
}

async function readRestoredUserId(claims: Record<string, unknown>): Promise<unknown> {
  const request = new NextRequest('http://localhost/api/proxy/iam/session', {
    headers: { cookie: `mms_token=${tokenWith(claims)}` },
  });
  const response = await GET(request, { params: Promise.resolve({ path: ['session'] }) });
  return (await response.json()).user.userId;
}

describe('signing in through the sign-in proxy', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(SIGN_IN_ROUTES)('#401 TC1 a sign-in with %s sets the session cookies', async (route) => {
    const answer = { status: true, data: { accessToken: 'token-b', tenantId: 'tenant-b' } };
    answerSignIn(answer);

    const response = await signIn(route);

    expect(await response.json()).toEqual(answer);
    const [tokenCookie, tenantCookie] = response.headers.getSetCookie();
    expect(tokenCookie).toMatch(/^mms_token=token-b; Path=\/; .*Max-Age=604800; HttpOnly; SameSite=lax$/);
    expect(tenantCookie).toMatch(/^mms_tenant_id=tenant-b; Path=\/; .*Max-Age=604800; HttpOnly; SameSite=lax$/);
  });

  it.each(SIGN_IN_ROUTES)('#401 TC2 a new sign-in replaces the earlier session: %s', async (route) => {
    answerSignIn({ status: true, data: { accessToken: 'token-b', unitId: 'unit-b' } });
    const withTenant = await signIn(route);
    expect(withTenant.headers.getSetCookie()[1]).toContain('mms_tenant_id=unit-b;');

    answerSignIn({ status: true, data: { accessToken: 'token-b' } });
    const withoutTenant = await signIn(route);
    expect(withoutTenant.headers.getSetCookie()[0]).toContain('mms_token=token-b;');
    expect(readDeletedCookies(withoutTenant)).toEqual(['mms_tenant_id']);
  });

  it.each([
    { refusal: 'an error status', content: { status: true, data: { accessToken: 'token-b' } }, httpStatus: 401 },
    { refusal: 'no access token', content: { status: true, data: {} }, httpStatus: 200 },
    { refusal: 'status false', content: { status: false, data: { accessToken: 'token-b' } }, httpStatus: 200 },
    { refusal: 'no status', content: { data: { accessToken: 'token-b' } }, httpStatus: 200 },
    { refusal: 'no content', content: null, httpStatus: 200 },
  ])('#401 TC3 a refused sign-in changes no cookie: $refusal', async ({ content, httpStatus }) => {
    for (const route of SIGN_IN_ROUTES) {
      answerSignIn(content, httpStatus);
      const response = await signIn(route);
      expect(response.status).toBe(httpStatus);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
  });

  it('#401 TC3 a refused sign-in changes no cookie: content that is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html></html>', { status: 200 })));

    const response = await signIn('login');

    expect(await response.text()).toBe('<html></html>');
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it.each([
    { claims: { sub: 'from-sub', id: 'from-id', user_id: 'from-user-id' }, userId: 'from-user-id' },
    { claims: { sub: 'from-sub', id: 'from-id', user_id: '' }, userId: 'from-id' },
    { claims: { sub: 'from-sub' }, userId: 'from-sub' },
    { claims: {}, userId: '' },
  ])('#401 TC4 the user id is the same after a reload: "$userId"', async ({ claims, userId }) => {
    expect(readUserId(claims)).toBe(userId);
    expect(await readRestoredUserId(claims)).toBe(userId);
  });
});
