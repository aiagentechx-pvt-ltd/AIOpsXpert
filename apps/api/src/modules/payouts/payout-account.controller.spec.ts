import 'reflect-metadata';
import { randomBytes } from 'crypto';
import { INestApplication, Inject, MiddlewareConsumer, Module, NestModule, Scope, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory, REQUEST, Reflector } from '@nestjs/core';
import { EnvKmsClient } from '@aiopsxpert/ai';
import { ConnectPayoutAccountRequest } from '@aiopsxpert/api-contracts';
import { AuditEngine } from '@aiopsxpert/audit';
import { TenantContext } from '@aiopsxpert/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionGuard, TenantGuard } from '../../common/guards/auth.guard';
import { IdempotencyMiddleware } from '../../common/idempotency/idempotency.middleware';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { TransformInterceptor } from '../../interceptors/transform.interceptor';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../../middleware/tenant.middleware';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { InMemoryPayoutAccountRepository, InMemoryUnitOfWork } from './in-memory-payout-account.test';
import { PayoutAccountController } from './payout-account.controller';
import { PayoutAccountService } from './payout-account.service';

const PROVIDER_ADDRESS = 'https://api.razorpay.com/';
const KEY_SECRET = 'a-key-secret-of-the-tenant';
const ACCOUNT_NUMBER = '7878780080310316';
const ACCOUNT = { keyId: 'rzp_test_AbC123', keySecret: KEY_SECRET, accountNumber: ACCOUNT_NUMBER };

const GET = { method: 'GET', path: '/payouts/account' };
const CONNECT = { method: 'POST', path: '/payouts/account', body: ACCOUNT };
const TEST = { method: 'POST', path: '/payouts/account/test' };
const REMOVE = { method: 'DELETE', path: '/payouts/account' };
const ROUTES = [
  { route: 'GET /payouts/account', request: GET },
  { route: 'POST /payouts/account', request: CONNECT },
  { route: 'POST /payouts/account/test', request: TEST },
  { route: 'DELETE /payouts/account', request: REMOVE },
];

interface ApiRequest {
  method: string;
  path: string;
  body?: object;
}

const accountRepo = new InMemoryPayoutAccountRepository();
const auditLogRepo = new InMemoryAuditLogRepository();
const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
const unitOfWork = new InMemoryUnitOfWork(accountRepo, auditLogRepo);
const logged: unknown[] = [];
const sendRequest = globalThis.fetch;
let providerAccepts = true;

/** Never reaches the provider. A refusal repeats the secrets, as a careless provider could. */
const fetchWithoutProvider: typeof fetch = async (address, options) => {
  if (!String(address).startsWith(PROVIDER_ADDRESS)) return sendRequest(address, options);
  if (providerAccepts) return Response.json({ entity: 'collection', count: 0, items: [] });
  const description = `Refused ${KEY_SECRET} for ${ACCOUNT_NUMBER}`;
  return Response.json({ error: { code: 'BAD_REQUEST_ERROR', description } }, { status: 401 });
};

// The test compiler leaves out the type Nest needs to inject the service, so it is named here.
Inject(PayoutAccountService)(PayoutAccountController, undefined, 0);

@Module({
  controllers: [PayoutAccountController],
  providers: [
    { provide: APP_GUARD, useFactory: () => new TenantGuard(new Reflector()) },
    { provide: APP_GUARD, useFactory: () => new PermissionGuard(new Reflector()) },
    // The token of a test request is the signed-in user itself, encoded.
    {
      provide: IAM_TOKEN_VERIFIER,
      useValue: { verify: async (token: string) => JSON.parse(Buffer.from(token, 'base64url').toString()) },
    },
    { provide: TenantContext, scope: Scope.REQUEST, useFactory: (request) => request.tenantContext, inject: [REQUEST] },
    {
      provide: PayoutAccountService,
      useFactory: (tenant: TenantContext) => new PayoutAccountService(accountRepo, kms, auditService, tenant, unitOfWork),
      inject: [TenantContext],
    },
  ],
})
class PayoutAccountApiModule implements NestModule {
  // The same middleware, in the same order, as AppModule.
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware, IdempotencyMiddleware).forRoutes('{*splat}');
  }
}

describe('Payout account routes', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    vi.stubGlobal('fetch', fetchWithoutProvider);
    // Without a Redis address the idempotency cache stays in memory.
    vi.stubEnv('REDIS_URL', '');
    const keep = (...entry: unknown[]) => void logged.push(...entry);
    app = await NestFactory.create(PayoutAccountApiModule, {
      logger: { log: keep, warn: keep, error: keep, debug: keep, verbose: keep },
    });
    // The same as in main.ts.
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());
    // The test compiler leaves out the type of the request body too, so the pipe is told.
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, expectedType: ConnectPayoutAccountRequest }));
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    accountRepo.stored = [];
    accountRepo.hasOpenPayout = false;
    auditLogRepo.saved.length = 0;
    logged.length = 0;
    providerAccepts = true;
  });

  async function send({ method, path, body }: ApiRequest, permissions = ['settings:manage'], idempotencyKey?: string) {
    const user = { tenantId: 'tenant-a', userId: 'user-admin', permissions };
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${Buffer.from(JSON.stringify(user)).toString('base64url')}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey && { 'X-Idempotency-Key': idempotencyKey }),
      },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, text: await response.text() };
  }

  /** Connects an account and returns its webhook secret, which no later answer may hold. */
  async function connectedWebhookSecret(): Promise<string> {
    const { status, text } = await send(CONNECT);
    expect(status).toBe(201);
    return JSON.parse(text).data.webhookSecret;
  }

  function expectNoSecret(texts: string[], webhookSecret: string): void {
    for (const text of texts) {
      for (const secret of [KEY_SECRET, ACCOUNT_NUMBER, webhookSecret]) expect(text).not.toContain(secret);
    }
  }

  it.each(ROUTES)('#287 TC2 no answer, log line or audit entry holds a secret: $route', async ({ request }) => {
    const webhookSecret = await connectedWebhookSecret();

    const { status, text } = await send(request);

    expect(status).toBeLessThan(300);
    const newWebhookSecret = request === CONNECT ? JSON.parse(text).data.webhookSecret : webhookSecret;
    expectNoSecret([text, JSON.stringify(logged), JSON.stringify(auditLogRepo.saved)], webhookSecret);
    expectNoSecret([JSON.stringify(logged), JSON.stringify(auditLogRepo.saved)], newWebhookSecret);
  });

  it.each(ROUTES.filter(({ request }) => request === CONNECT || request === TEST))(
    '#287 TC2 a refusal by the provider holds no secret: $route',
    async ({ request }) => {
      const webhookSecret = await connectedWebhookSecret();
      providerAccepts = false;

      const { status, text } = await send(request);

      expect(status).toBe(400);
      expect(text).toContain('RazorpayX refused this account.');
      expect(JSON.stringify(logged)).toContain('RazorpayX refused this account.');
      expectNoSecret([text, JSON.stringify(logged), JSON.stringify(auditLogRepo.saved)], webhookSecret);
    },
  );

  it('#287 TC2 a malformed request gets 400 without its values', async () => {
    const { status, text } = await send({ ...CONNECT, body: { ...ACCOUNT, keyId: KEY_SECRET } });

    expect(status).toBe(400);
    expectNoSecret([text, JSON.stringify(logged)], KEY_SECRET);
    expect(accountRepo.stored).toEqual([]);
  });

  it('#287 TC2 the idempotency store does not give the webhook secret again', async () => {
    const first = await send(CONNECT, undefined, 'key-1');
    // The store is written just after the answer is sent; until then a repeat gets 409.
    const repeat = await vi.waitFor(async () => {
      const answer = await send(CONNECT, undefined, 'key-1');
      expect(answer.status).toBe(201);
      return answer;
    });

    expect(repeat.text).not.toContain(JSON.parse(first.text).data.webhookSecret);
  });

  it.each(ROUTES.filter(({ request }) => request === CONNECT || request === REMOVE))(
    '#287 TC4 an open payout answers 409: $route',
    async ({ request }) => {
      await connectedWebhookSecret();
      accountRepo.hasOpenPayout = true;

      const { status, text } = await send(request);

      expect(status).toBe(409);
      expect(JSON.parse(text)).toMatchObject({ success: false, intlCode: 'ERROR_PAYOUT_CONFLICT' });
    },
  );

  it.each(ROUTES)('#287 TC5 a user without settings:manage gets 403: $route', async ({ request }) => {
    const { status } = await send(request, ['work-order:read']);

    expect(status).toBe(403);
    expect(accountRepo.stored).toEqual([]);
  });
});
