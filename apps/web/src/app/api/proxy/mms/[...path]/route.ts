import { NextRequest, NextResponse } from 'next/server';

const MMS_BACKEND_URL = process.env.MMS_BACKEND_URL || 'http://localhost:3333/api/v1';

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
  
  // Keep original query params
  const url = new URL(req.url);
  const searchParams = url.search;
  const upstreamUrl = `${MMS_BACKEND_URL}/${path}${searchParams}`;
  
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

  // Attach tenantId from cookie if not already set
  const tenantId = req.cookies.get('mms_tenant_id')?.value;
  if (tenantId && !headers.has('x-tenant-id')) {
    headers.set('x-tenant-id', tenantId);
  }

  let body = undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await req.text();
  }

  const response = await fetch(upstreamUrl, {
    method: req.method,
    headers,
    body,
  });

  const responseHeaders = new Headers(response.headers);
  responseHeaders.delete('set-cookie');

  return new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}
