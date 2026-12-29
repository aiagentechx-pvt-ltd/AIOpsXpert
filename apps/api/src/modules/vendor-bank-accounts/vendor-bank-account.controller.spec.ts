import 'reflect-metadata';
import { randomBytes } from 'crypto';
import { INestApplication, Inject, MiddlewareConsumer, Module, NestModule, Scope, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory, REQUEST, Reflector } from '@nestjs/core';
import { EnvKmsClient } from '@aiopsxpert/ai';
import { ConfirmVendorBankAccountRequest, EnterVendorBankAccountRequest } from '@aiopsxpert/api-contracts';
import { AuditEngine } from '@aiopsxpert/audit';
import { TenantContext, VendorBankAccountStatus } from '@aiopsxpert/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionGuard, TenantGuard } from '../../common/guards/auth.guard';
import { IdempotencyMiddleware } from '../../common/idempotency/idempotency.middleware';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { TransformInterceptor } from '../../interceptors/transform.interceptor';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../../middleware/tenant.middleware';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { InMemoryUnitOfWork } from '../payouts/in-memory-payout-account.test';
import {
  InMemoryVendorBankAccountRepository,
  OTHER_VENDOR,
  procurementRepo,
  TENANT_A,
  TENANT_B,
  VENDOR,
} from './in-memory-vendor-bank-account.test';
import { VendorBankAccountController } from './vendor-bank-account.controller';
import { VendorBankAccountService } from './vendor-bank-account.service';

const ACCOUNT_NUMBER = '50100012345678';
const DETAILS = {
  holderName: 'Shree Traders',
  ifsc: 'HDFC0001234',
  accountNumber: ACCOUNT_NUMBER,
  accountNumberAgain: ACCOUNT_NUMBER,
};
const DIGITS = { accountLastFour: '5678' };
const FIRST_ADMIN = { tenantId: TENANT_A, userId: 'first-admin', permissions: ['settings:manage'] };
const SECOND_ADMIN = { ...FIRST_ADMIN, userId: 'second-admin' };

interface ApiRequest {
  method: string;
  path: string;
  body?: object;
}

const accountsOf = (vendorId: string) => `/masters/procurement/vendors/${vendorId}/bank-accounts`;
const find = { method: 'GET', path: accountsOf(VENDOR) };
const enter = (body: object = DETAILS) => ({ method: 'POST', path: accountsOf(VENDOR), body });
const confirm = (id: string, body: object = DIGITS) => ({ method: 'POST', path: `${accountsOf(VENDOR)}/${id}/confirm`, body });
const reject = (id: string) => ({ method: 'POST', path: `${accountsOf(VENDOR)}/${id}/reject` });

const ROUTES: { route: string; requestFor: (pendingId: string) => ApiRequest }[] = [
  { route: 'GET', requestFor: () => find },
  { route: 'POST', requestFor: () => enter() },
  { route: 'POST :id/confirm', requestFor: (id) => confirm(id) },
  { route: 'POST :id/reject', requestFor: (id) => reject(id) },
];

const accountRepo = new InMemoryVendorBankAccountRepository();
const auditLogRepo = new InMemoryAuditLogRepository();
const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
const unitOfWork = new InMemoryUnitOfWork(accountRepo, auditLogRepo);
const logged: unknown[] = [];

// The test compiler leaves out the types that Nest needs to inject the service and to check the requests.
Inject(VendorBankAccountService)(VendorBankAccountController, undefined, 0);
const setParameterTypes = (route: 'enter' | 'confirm', types: unknown[]) =>
  Reflect.defineMetadata('design:paramtypes', types, VendorBankAccountController.prototype, route);
setParameterTypes('enter', [String, EnterVendorBankAccountRequest]);
setParameterTypes('confirm', [String, String, ConfirmVendorBankAccountRequest]);

@Module({
  controllers: [VendorBankAccountController],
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
      provide: VendorBankAccountService,
      useFactory: (tenant: TenantContext) =>
        new VendorBankAccountService(accountRepo, procurementRepo, kms, auditService, tenant, unitOfWork),
      inject: [TenantContext],
    },
  ],
})
class VendorBankAccountApiModule implements NestModule {
  // The same middleware, in the same order, as AppModule.
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware, IdempotencyMiddleware).forRoutes('{*splat}');
  }
}

describe('Vendor bank account routes', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    // Without a Redis address the idempotency cache stays in memory.
    vi.stubEnv('REDIS_URL', '');
    const recordLog = (...entry: unknown[]) => void logged.push(...entry);
    app = await NestFactory.create(VendorBankAccountApiModule, {
      logger: { log: recordLog, warn: recordLog, error: recordLog, debug: recordLog, verbose: recordLog },
    });
    // The same as in main.ts.
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    accountRepo.stored = [];
    auditLogRepo.saved.length = 0;
    logged.length = 0;
  });

  async function send({ method, path, body }: ApiRequest, user = FIRST_ADMIN) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${Buffer.from(JSON.stringify(user)).toString('base64url')}`,
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, text: await response.text() };
  }

  /** The id of an account that the first admin entered. */
  async function pendingId(): Promise<string> {
    const { status, text } = await send(enter());
    expect(status).toBe(201);
    return JSON.parse(text).data.id;
  }

  const logAndAudit = () => JSON.stringify([logged, auditLogRepo.saved]);

  it.each(ROUTES)('#288 TC4 no answer, log line or audit entry holds the full number: $route', async ({ requestFor }) => {
    const id = await pendingId();

    const { status, text } = await send(requestFor(id), SECOND_ADMIN);

    expect(status).toBeLessThan(300);
    expect(text + logAndAudit()).not.toContain(ACCOUNT_NUMBER);
  });

  it.each([
    { refusal: 'a malformed name', status: 400, requestFor: () => enter({ ...DETAILS, holderName: 'Shree & Sons' }) },
    { refusal: 'a malformed number', status: 400, requestFor: () => enter({ ...DETAILS, accountNumber: `${ACCOUNT_NUMBER}-1` }) },
    { refusal: 'two numbers that differ', status: 400, requestFor: () => enter({ ...DETAILS, accountNumberAgain: '123456' }) },
    {
      refusal: 'wrong digits',
      status: 400,
      user: SECOND_ADMIN,
      requestFor: (id: string) => confirm(id, { accountLastFour: '0000' }),
    },
    {
      refusal: 'the full number as digits',
      status: 400,
      user: SECOND_ADMIN,
      requestFor: (id: string) => confirm(id, { accountLastFour: ACCOUNT_NUMBER }),
    },
    { refusal: 'the admin who entered it', status: 403, requestFor: (id: string) => confirm(id) },
  ])('#288 TC4 a refusal does not hold the full number: $refusal', async ({ status, user, requestFor }) => {
    const id = await pendingId();

    const answer = await send(requestFor(id), user);

    expect(answer.status).toBe(status);
    expect(answer.text + logAndAudit()).not.toContain(ACCOUNT_NUMBER);
    expect(accountRepo.stored).toMatchObject([{ id, status: VendorBankAccountStatus.Pending }]);
  });

  it('#288 TC4 before the account is confirmed its last four digits are nowhere', async () => {
    const id = await pendingId();
    const answers = [await send(find, SECOND_ADMIN), await send(confirm(id, { accountLastFour: '0000' }), SECOND_ADMIN)];
    await send(reject(id), SECOND_ADMIN);

    expect(JSON.stringify(answers) + logAndAudit()).not.toContain(DIGITS.accountLastFour);
  });

  it.each(ROUTES)('#288 TC5 a vendor of another tenant is not found: $route', async ({ requestFor }) => {
    const id = await pendingId();

    const { status } = await send(requestFor(id), { ...SECOND_ADMIN, tenantId: TENANT_B });

    expect(status).toBe(404);
    expect(accountRepo.stored).toMatchObject([{ id, status: VendorBankAccountStatus.Pending }]);
  });

  it('#288 TC5 the account of another vendor is not found', async () => {
    const id = await pendingId();

    const { status } = await send({ ...reject(id), path: `${accountsOf(OTHER_VENDOR)}/${id}/reject` });

    expect(status).toBe(404);
  });

  it('#288 a decided account answers 409', async () => {
    const id = await pendingId();
    expect((await send(confirm(id), SECOND_ADMIN)).status).toBe(200);

    const { status, text } = await send(reject(id), SECOND_ADMIN);

    expect(status).toBe(409);
    expect(JSON.parse(text)).toMatchObject({ success: false, intlCode: 'ERROR_PAYOUT_CONFLICT' });
  });

  it.each(ROUTES)('#288 a user without settings:manage gets 403: $route', async ({ requestFor }) => {
    const id = await pendingId();

    const { status } = await send(requestFor(id), { ...SECOND_ADMIN, permissions: ['work-order:read'] });

    expect(status).toBe(403);
    expect(accountRepo.stored).toMatchObject([{ id, status: VendorBankAccountStatus.Pending }]);
  });
});
