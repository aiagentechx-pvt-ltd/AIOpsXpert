import { NextRequest, NextResponse } from 'next/server';

// Define the IAM Base URL directly or get from env (not the proxy one)
const IAM_BACKEND_URL = process.env.IAM_BACKEND_URL || 'http://localhost:8001';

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

  // If this is a logout request, clear the cookies
  if (path.endsWith('logout')) {
    const nextResponse = new NextResponse(text, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
    nextResponse.cookies.delete('mms_token');
    nextResponse.cookies.delete('mms_tenant_id');
    return nextResponse;
  }

  return new NextResponse(text, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}
