import 'reflect-metadata';
import { createHmac } from 'crypto';
import { INestApplication, Inject, MiddlewareConsumer, Module, NestModule, Scope } from '@nestjs/common';
import { APP_GUARD, NestFactory, REQUEST, Reflector } from '@nestjs/core';
import { InvoiceStatus, PaymentStatus, TenantContext } from '@aiopsxpert/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionGuard, TenantGuard } from '../../common/guards/auth.guard';
import { IdempotencyMiddleware } from '../../common/idempotency/idempotency.middleware';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../../middleware/tenant.middleware';
import { BillingController } from '../billing/billing.controller';
import { BillingService } from '../billing/billing.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

const SECRET = 'configured-for-this-test';

const BILLING = {
  path: '/billing/webhook/razorpay',
  body: JSON.stringify({
    event: 'subscription.activated',
    payload: { subscription: { entity: { id: 'subscription-1', notes: { tenantId: 'tenant-1' } } } },
  }),
};
const PAYMENTS = {
  path: '/payments/webhook/razorpay',
  body: JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { order_id: 'order-1' } } } }),
};

const saveSubscription = vi.fn();
const publish = vi.fn();
const findPaymentByReference = vi.fn();
const updatePaymentStatus = vi.fn();
const updateInvoiceStatus = vi.fn();
const logError = vi.fn();

/** Holds only the members a webhook uses, so it is left untyped: a complete repository would hide which ones count. */
function standIn(members: object) {
  return Object.assign(Object.create(null), members);
}

const subscriptions = standIn({ findByTenantId: async () => null, saveSubscription });
const plans = standIn({ findAll: async () => [] });
const payments = standIn({ findByReference: findPaymentByReference, updateStatus: updatePaymentStatus });
const invoices = standIn({ updateStatus: updateInvoiceStatus });
const logger = standIn({ setContext: vi.fn(), log: vi.fn(), error: logError });

// The test compiler leaves out the types Nest needs to inject the services, so they are named here.
Inject(BillingService)(BillingController, undefined, 0);
Inject(PaymentsService)(PaymentsController, undefined, 0);

@Module({
  controllers: [BillingController, PaymentsController],
  providers: [
    { provide: APP_GUARD, useFactory: () => new TenantGuard(new Reflector()) },
    { provide: APP_GUARD, useFactory: () => new PermissionGuard(new Reflector()) },
    { provide: IAM_TOKEN_VERIFIER, useValue: standIn({}) },
    // Built for each request, as in AppModule.
    { provide: TenantContext, scope: Scope.REQUEST, useFactory: (request) => request.tenantContext, inject: [REQUEST] },
    {
      provide: BillingService,
      useFactory: (tenant: TenantContext) => new BillingService(standIn({ publish }), tenant, subscriptions, plans),
      inject: [TenantContext],
    },
    {
      provide: PaymentsService,
      useFactory: (tenant: TenantContext) => new PaymentsService(payments, invoices, tenant, logger),
      inject: [TenantContext],
    },
  ],
})
class WebhooksModule implements NestModule {
  // The same middleware, in the same order, as AppModule.
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware, IdempotencyMiddleware).forRoutes('*');
  }
}

function sign(body: string, secret = SECRET): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

describe('Razorpay webhook routes', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    // Without a Redis address the idempotency cache stays in memory.
    vi.stubEnv('REDIS_URL', '');
    app = await NestFactory.create(WebhooksModule, { logger: false, rawBody: true });
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', SECRET);
    vi.clearAllMocks();
    findPaymentByReference.mockResolvedValue({ id: 'payment-1', tenantId: 'tenant-1', invoiceId: 'invoice-1' });
  });

  /** Sends the event without a tenant or a sign-in, unless the headers add one. */
  function send(webhook: { path: string; body: string }, headers: Record<string, string>) {
    return fetch(`${baseUrl}${webhook.path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: webhook.body,
    });
  }

  async function expectRefused(response: Response) {
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ success: false, intlCode: 'ERROR_UNAUTHORIZED' });
  }

  function expectNothingChanged() {
    expect(saveSubscription).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
    expect(updatePaymentStatus).not.toHaveBeenCalled();
    expect(updateInvoiceStatus).not.toHaveBeenCalled();
  }

  it('#243 TC2 the Razorpay payments webhook needs no signed-in user', async () => {
    const response = await send(PAYMENTS, { 'x-razorpay-signature': sign(PAYMENTS.body) });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true });
  });

  it('#243 TC2 the Razorpay billing webhook needs no signed-in user', async () => {
    const response = await send(BILLING, { 'x-razorpay-signature': sign(BILLING.body) });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ received: true });
  });

  describe.each([BILLING, PAYMENTS])('$path', (webhook) => {
    it.each<{ case: string; headers: Record<string, string> }>([
      { case: 'missing', headers: {} },
      { case: 'malformed', headers: { 'x-razorpay-signature': 'not-a-signature' } },
      { case: 'made with another secret', headers: { 'x-razorpay-signature': sign(webhook.body, 'another-secret') } },
      { case: 'made for another body', headers: { 'x-razorpay-signature': sign('{}') } },
    ])('#243 TC3 an event whose signature is not valid changes nothing: $case', async ({ headers }) => {
      await expectRefused(await send(webhook, headers));

      expectNothingChanged();
    });

    it('#243 TC3 an event whose signature is not valid changes nothing: the idempotency key was used before', async () => {
      const usedBefore = { 'x-idempotency-key': `key-of-${webhook.path}`, 'x-tenant-id': 'tenant-1' };
      const accepted = await send(webhook, { ...usedBefore, 'x-razorpay-signature': sign(webhook.body) });
      expect(accepted.status).toBe(201);
      vi.clearAllMocks();

      await expectRefused(await send(webhook, usedBefore));

      expectNothingChanged();
    });

    it.each([
      { case: 'unset', secret: undefined },
      { case: 'empty', secret: '' },
    ])('#243 TC4 without a configured secret every event is refused: $case', async ({ secret }) => {
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', secret);

      await expectRefused(await send(webhook, { 'x-razorpay-signature': sign(webhook.body, '') }));

      expectNothingChanged();
    });

    it('#243 TC6 the signature is checked over the body exactly as it was sent', async () => {
      // Valid JSON for the same event, in a form that JSON.stringify never writes.
      const body = webhook.body.replace('{', '{ "note": "caf\\u00e9 \\/ bar",\n ');

      const response = await send({ path: webhook.path, body }, { 'x-razorpay-signature': sign(body) });

      expect(response.status).toBe(201);
    });
  });

  it('#243 TC4 without a configured secret the payments webhook names the variable in one error log', async () => {
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', undefined);

    await send(PAYMENTS, { 'x-razorpay-signature': sign(PAYMENTS.body) });

    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0][0]).toContain('RAZORPAY_WEBHOOK_SECRET');
  });

  it('#243 TC5 a signed event completes the payment of the tenant that owns it', async () => {
    await send(PAYMENTS, { 'x-razorpay-signature': sign(PAYMENTS.body), 'x-tenant-id': 'tenant-2' });

    expect(findPaymentByReference).toHaveBeenCalledWith('order-1');
    expect(updatePaymentStatus).toHaveBeenCalledTimes(1);
    expect(updatePaymentStatus).toHaveBeenCalledWith(
      'tenant-1',
      'payment-1',
      PaymentStatus.COMPLETED,
      expect.any(Date),
      JSON.parse(PAYMENTS.body),
    );
    expect(updateInvoiceStatus).toHaveBeenCalledTimes(1);
    expect(updateInvoiceStatus).toHaveBeenCalledWith(
      'tenant-1',
      'invoice-1',
      InvoiceStatus.Paid,
      'Payment processed via Razorpay webhook',
    );
  });

  it('#243 TC5 a signed event starts the subscription of the tenant it names', async () => {
    await send(BILLING, { 'x-razorpay-signature': sign(BILLING.body), 'x-tenant-id': 'tenant-2' });

    expect(saveSubscription).toHaveBeenCalledTimes(1);
    expect(saveSubscription).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 'tenant-1', status: 'active' }));
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 'tenant-1' }));
  });
});
