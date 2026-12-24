import { generateKeyPairSync } from 'crypto';
import { IamTokenVerifier } from '@aiopsxpert/auth';
import { Controller, Get, INestApplication, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { sign } from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GlobalExceptionFilter } from '../filters/global-exception.filter';
import { IAM_TOKEN_VERIFIER, TenantMiddleware, isHealthCheck } from './tenant.middleware';

/**
 * Boots a REAL Nest app with the same `forRoutes('*')` mounting as AppModule.
 * A unit test of isHealthCheck alone cannot catch the production bug: Express
 * strips the mount path, so inside the middleware `req.path` was `/` and the
 * health exemption never matched — /health returned 400 and Docker marked the
 * container unhealthy.
 */
@Controller()
class ProbeController {
  @Get('health') health() { return { status: 'ok' }; }
  @Get('readiness') readiness() { return { status: 'ready' }; }
  @Get('assets') assets() { return []; }
}

@Module({
  controllers: [ProbeController],
  providers: [
    TenantMiddleware,
    { provide: IAM_TOKEN_VERIFIER, useValue: { verify: async () => ({}) } },
  ],
})
class ProbeModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}

describe('TenantMiddleware health-check exemption', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    app = await NestFactory.create(ProbeModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(['/health', '/readiness', '/health?probe=docker'])(
    'lets %s through without a tenant',
    async (path) => {
      const res = await fetch(`${base}${path}`);
      expect(res.status).toBe(200);
    },
  );

  it('still rejects tenant-scoped routes without a tenant', async () => {
    const res = await fetch(`${base}/assets`);
    expect(res.status).toBe(400);
  });

  it('accepts tenant-scoped routes with X-Tenant-Id', async () => {
    const res = await fetch(`${base}/assets`, { headers: { 'x-tenant-id': 't-1' } });
    expect(res.status).toBe(200);
  });
});

describe('TenantMiddleware sign-in errors', () => {
  const signInService = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const someoneElse = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKey = signInService.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const claims = { user_id: 'user-1', tenant_id: 'tenant-1' };

  @Module({
    controllers: [ProbeController],
    providers: [TenantMiddleware, { provide: IAM_TOKEN_VERIFIER, useValue: new IamTokenVerifier({ publicKey }) }],
  })
  class SignInModule extends ProbeModule {}

  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    app = await NestFactory.create(SignInModule, { logger: false });
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  async function callWith(token: string) {
    const response = await fetch(`${base}/assets`, { headers: { Authorization: `Bearer ${token}` } });
    return { status: response.status, body: await response.json() };
  }

  it('#229 TC1 an expired sign-in is answered with a plain sentence', async () => {
    const token = sign(claims, signInService.privateKey, { algorithm: 'RS256', expiresIn: '-5m' });

    expect(await callWith(token)).toEqual({
      status: 401,
      body: expect.objectContaining({
        intlCode: 'ERROR_UNAUTHORIZED',
        error: expect.objectContaining({ message: 'Your sign-in has expired. Please sign in again.' }),
      }),
    });
  });

  it('#229 TC2 a token that is not valid keeps its answer', async () => {
    const token = sign(claims, someoneElse.privateKey, { algorithm: 'RS256', expiresIn: '5m' });

    expect(await callWith(token)).toEqual({
      status: 401,
      body: expect.objectContaining({
        intlCode: 'ERROR_UNAUTHORIZED',
        error: expect.objectContaining({ message: 'invalid signature' }),
      }),
    });
  });

  it('#229 TC3 a valid token is let through', async () => {
    const token = sign(claims, signInService.privateKey, { algorithm: 'RS256', expiresIn: '5m' });

    expect(await callWith(token)).toEqual({ status: 200, body: [] });
  });
});

describe('isHealthCheck', () => {
  it('matches only exact probe paths, ignoring the query string', () => {
    expect(isHealthCheck('/health')).toBe(true);
    expect(isHealthCheck('/health/ready')).toBe(true);
    expect(isHealthCheck('/readiness?x=1')).toBe(true);
    expect(isHealthCheck('/')).toBe(false);
    expect(isHealthCheck('/healthz')).toBe(false);
    expect(isHealthCheck('/health/../assets')).toBe(false);
  });
});
