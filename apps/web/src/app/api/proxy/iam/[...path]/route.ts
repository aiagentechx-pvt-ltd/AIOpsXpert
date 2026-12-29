import { NextRequest, NextResponse } from 'next/server';

// Define the IAM Base URL directly or get from env (not the proxy one)
const IAM_BACKEND_URL = process.env.IAM_BACKEND_URL || 'http://localhost:8001';

/** Shorter than the browser waits (see `lib/iam-client.ts`), so that the browser still gets the answer that deletes its cookies. */
const SIGN_OUT_TIMEOUT_MS = 3_000;

interface ProxyRouteContext {
  params: Promise<{ path: string[] }>;
}

export async function POST(req: NextRequest, { params }: ProxyRouteContext) {
  return handleProxy(req, (await params).path);
}

export async function GET(req: NextRequest, { params }: ProxyRouteContext) {
  return handleProxy(req, (await params).path);
}

export async function PUT(req: NextRequest, { params }: ProxyRouteContext) {
  return handleProxy(req, (await params).path);
}

export async function DELETE(req: NextRequest, { params }: ProxyRouteContext) {
  return handleProxy(req, (await params).path);
}

async function handleProxy(req: NextRequest, pathArray: string[]) {
  const path = pathArray.join('/');

  if (path === 'session' && req.method === 'GET') {
    const token = req.cookies.get('mms_token')?.value;
    const tenantId = req.cookies.get('mms_tenant_id')?.value || '';
    if (!token) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }
    // Simple JWT decoding (base64url)
    try {
      const payloadBase64 = token.split('.')[1];
      const decodedPayload = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf8'));
      
      const user = {
        token, // we still return token in memory, but not stored in localStorage
        userId: decodedPayload.sub || decodedPayload.user_id,
        tenantId: decodedPayload.tenant_id || decodedPayload.unitId || tenantId,
        appId: decodedPayload.appId || '',
        name: decodedPayload.name || decodedPayload.username || '',
        email: decodedPayload.email || '',
        roles: decodedPayload.roles || decodedPayload.realm_access?.roles || [],
        permissions: decodedPayload.permissions || []
      };
      
      return NextResponse.json({ authenticated: true, user });
    } catch (e) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }
  }

  const url = `${IAM_BACKEND_URL}/${path}`;
  
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'host' && key.toLowerCase() !== 'cookie') {
      headers.set(key, value);
    }
  });

  // Attach token from cookie
  const token = req.cookies.get('mms_token')?.value;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Bypass CSRF protection for IAM by sending a dummy token in both cookie and header
  const dummyCsrf = 'dummy-csrf-token';
  headers.set('x-csrf-token', dummyCsrf);
  headers.set('Cookie', `X-CSRF-TOKEN=${dummyCsrf}`);

  let body = undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await req.text();
  }

  if (path.endsWith('logout')) {
    return signOut(url, { method: req.method, headers, body });
  }

  const response = await fetch(url, {
    method: req.method,
    headers,
    body,
  });

  const responseHeaders = new Headers(response.headers);
  // Remove upstream cookies so they don't overwrite ours
  responseHeaders.delete('set-cookie');

  const text = await response.text();

  // If this is a login request and it succeeded, we extract the token
  if (path.endsWith('login') && response.ok) {
    try {
      const data = JSON.parse(text);
      if (data.data?.accessToken) {
        const nextResponse = new NextResponse(text, {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
        });
        
        // Set secure HTTP-only cookies
        nextResponse.cookies.set('mms_token', data.data.accessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 7 * 24 * 3600, // 7 days
        });

        // Store tenantId in a cookie as well so the MMS proxy can access it
        if (data.data.tenantId || data.data.unitId) {
            nextResponse.cookies.set('mms_tenant_id', data.data.tenantId || data.data.unitId || '', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                path: '/',
                maxAge: 7 * 24 * 3600,
            });
        }

        return nextResponse;
      }
    } catch (e) {
      // JSON parse failed, fall through
    }
  }

  return new NextResponse(text, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

/** Ends the session at the sign-in service, and deletes this browser's session cookies whatever that service answers. */
async function signOut(url: string, request: RequestInit): Promise<NextResponse> {
  const response = await forwardSignOut(url, request);
  response.cookies.delete('mms_token');
  response.cookies.delete('mms_tenant_id');
  return response;
}

async function forwardSignOut(url: string, request: RequestInit): Promise<NextResponse> {
  try {
    // The time limit also covers reading the content.
    const upstream = await fetch(url, { ...request, signal: AbortSignal.timeout(SIGN_OUT_TIMEOUT_MS) });
    const text = await upstream.text();
    const headers = new Headers(upstream.headers);
    headers.delete('set-cookie');
    // A 204 may not have content, not even an empty text.
    return new NextResponse(text || null, { status: upstream.status, statusText: upstream.statusText, headers });
  } catch {
    // Not thrown on, because the browser needs an answer that deletes its cookies.
    return NextResponse.json({ status: false, message: 'The sign-in service did not answer' }, { status: 502 });
  }
}
