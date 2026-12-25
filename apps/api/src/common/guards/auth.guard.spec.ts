import { Controller, Get, INestApplication, MiddlewareConsumer, Module, NestModule, Post } from '@nestjs/common';
import { APP_GUARD, NestFactory, Reflector } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../../middleware/tenant.middleware';
import { IdempotencyMiddleware } from '../idempotency/idempotency.middleware';
import { Public, TenantGuard } from './auth.guard';

const TENANT_HEADER = { 'x-tenant-id': 'tenant-a' };
const SIGNED_IN_HEADERS = { ...TENANT_HEADER, authorization: 'Bearer token-of-user-1' };

@Controller('indents')
class IndentController {
  @Get()
  list() {
    return ['indent-1'];
  }

  @Post()
  create() {
    return { id: 'indent-2' };
  }

  @Public()
  @Get('public')
  listPublic() {
    return ['public-indent'];
  }

  @Public()
  @Post('public')
  createPublic() {
    return { id: 'public-indent' };
  }
}

@Module({
  controllers: [IndentController],
  providers: [
    // Built by hand because the test compiler leaves out the types Nest needs to inject the Reflector.
    { provide: APP_GUARD, useFactory: () => new TenantGuard(new Reflector()) },
    { provide: IAM_TOKEN_VERIFIER, useValue: { verify: async () => ({ tenantId: 'tenant-a', userId: 'user-1' }) } },
  ],
})
class GuardedModule implements NestModule {
  // The same middleware, in the same order, as AppModule.
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware, IdempotencyMiddleware).forRoutes('{*splat}');
  }
}

describe('Routes behind the global TenantGuard', () => {
  let app: INestApplication;
  let indentsUrl: string;

  beforeAll(async () => {
    // Without a Redis address the idempotency cache stays in memory.
    vi.stubEnv('REDIS_URL', '');
    app = await NestFactory.create(GuardedModule, { logger: false });
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.listen(0, '127.0.0.1');
    indentsUrl = `${await app.getUrl()}/indents`;
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('#186 TC1 a route that is not public answers 401 without a signed-in user', async () => {
    const response = await fetch(indentsUrl, { headers: TENANT_HEADER });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ success: false, intlCode: 'ERROR_UNAUTHORIZED' });
  });

  it('#186 TC1 a refused write can be sent again with the same idempotency key after signing in', async () => {
    const idempotencyHeader = { 'x-idempotency-key': 'refused-first' };

    const refused = await fetch(indentsUrl, { method: 'POST', headers: { ...TENANT_HEADER, ...idempotencyHeader } });
    const accepted = await fetch(indentsUrl, { method: 'POST', headers: { ...SIGNED_IN_HEADERS, ...idempotencyHeader } });

    expect(refused.status).toBe(401);
    expect(accepted.status).toBe(201);
  });

  it('#186 TC1 a write is refused without a signed-in user when its idempotency key was used before', async () => {
    const idempotencyHeader = { 'x-idempotency-key': 'accepted-first' };

    const accepted = await fetch(indentsUrl, { method: 'POST', headers: { ...SIGNED_IN_HEADERS, ...idempotencyHeader } });
    const refused = await fetch(indentsUrl, { method: 'POST', headers: { ...TENANT_HEADER, ...idempotencyHeader } });

    expect(accepted.status).toBe(201);
    expect(refused.status).toBe(401);
  });

  it('#186 TC2 a signed-in user reaches a route that is not public', async () => {
    const response = await fetch(indentsUrl, { headers: SIGNED_IN_HEADERS });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(['indent-1']);
  });

  it('#186 TC3 a public route answers without a signed-in user', async () => {
    const response = await fetch(`${indentsUrl}/public`, { headers: TENANT_HEADER });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(['public-indent']);
  });

  it('#186 TC3 a public write sent twice with one idempotency key is answered from the first', async () => {
    const publicWrite = { method: 'POST', headers: { ...TENANT_HEADER, 'x-idempotency-key': 'public-write' } };

    const first = await fetch(`${indentsUrl}/public`, publicWrite);
    const second = await fetch(`${indentsUrl}/public`, publicWrite);

    expect(first.headers.get('x-idempotent-replay')).toBeNull();
    expect(second.headers.get('x-idempotent-replay')).toBe('true');
    expect(second.status).toBe(201);
  });
});
