import { NextResponse } from 'next/server';

/**
 * Container liveness probe.
 *
 * Consumed by the `aiopsxpert-web` healthcheck in aiagentechx-infra's
 * docker-compose.yml (`wget -qO- http://localhost:3000/api/health`). Without
 * this route the container reports unhealthy forever. Keep the path in sync
 * with that file.
 *
 * force-dynamic prevents Next from prerendering this at build time into a
 * static response — a cached 200 would report healthy even after the server
 * had stopped being able to serve requests.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'aiopsxpert-web',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
}
