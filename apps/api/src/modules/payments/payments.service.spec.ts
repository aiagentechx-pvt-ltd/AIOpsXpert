import 'reflect-metadata';
import { createHmac } from 'crypto';
import { UnauthorizedException } from '@nestjs/common';
import {
  Invoice,
  InvoiceRepository,
  InvoiceStatus,
  Payment,
  PaymentGatewayResponse,
  PaymentMethod,
  PaymentRepository,
  PaymentStatus,
  TenantContext,
} from '@aiopsxpert/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

const SECRET = 'configured-for-this-test';
const EVENT = { type: 'payment_intent.succeeded', data: { object: { id: 'intent-1' } } };
const BODY = JSON.stringify(EVENT);
const NOW = new Date('2026-12-24T09:00:00Z');
const NOW_SECONDS = NOW.getTime() / 1000;

function signatureFor(body: string, secret: string, time = NOW_SECONDS): string {
  return createHmac('sha256', secret).update(`${time}.${body}`).digest('hex');
}

describe('PaymentsService Stripe webhook', () => {
  const updatePaymentStatus = vi.fn();
  const updateInvoiceStatus = vi.fn();
  const logError = vi.fn();
  let service: PaymentsService;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.resetAllMocks();
    // The event names a known payment, so an accepted request always changes it.
    const payments = Object.assign(Object.create(null), {
      findByReference: async () => ({ id: 'payment-1', tenantId: 'tenant-1', invoiceId: 'invoice-1' }),
      updateStatus: updatePaymentStatus,
    });
    const invoices = Object.assign(Object.create(null), { updateStatus: updateInvoiceStatus });
    const logger = Object.assign(Object.create(null), { setContext: vi.fn(), log: vi.fn(), error: logError });
    service = new PaymentsService(payments, invoices, TenantContext.create({ tenantId: 'tenant-1' }), logger);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  function expectNothingChanged() {
    expect(updatePaymentStatus).not.toHaveBeenCalled();
    expect(updateInvoiceStatus).not.toHaveBeenCalled();
  }

  function expectPaymentCompleted() {
    expect(updatePaymentStatus).toHaveBeenCalledWith('tenant-1', 'payment-1', PaymentStatus.COMPLETED, NOW, EVENT);
    expect(updateInvoiceStatus).toHaveBeenCalledWith(
      'tenant-1',
      'invoice-1',
      InvoiceStatus.Paid,
      'Payment processed via Stripe webhook',
    );
  }

  it.each([
    ['unset, signed', undefined, `t=${NOW_SECONDS},v1=${signatureFor(BODY, 'any-other-value')}`],
    ['unset, unsigned', undefined, undefined],
    ['empty, signed with an empty secret', '', `t=${NOW_SECONDS},v1=${signatureFor(BODY, '')}`],
    ['empty, unsigned', '', undefined],
  ])(
    '#222 TC1 without a configured secret every request is refused and the variable is named: %s',
    async (_case, secret, signature) => {
      vi.stubEnv('STRIPE_WEBHOOK_SECRET', secret);

      await expect(service.handleWebhook('stripe', BODY, signature)).rejects.toThrow(UnauthorizedException);

      expectNothingChanged();
      expect(logError).toHaveBeenCalledTimes(1);
      expect(logError.mock.calls[0][0]).toContain('STRIPE_WEBHOOK_SECRET');
    },
  );

  it('#222 TC2 a correctly signed event completes the payment and its invoice', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);

    const result = await service.handleWebhook('stripe', BODY, `t=${NOW_SECONDS},v1=${signatureFor(BODY, SECRET)}`);

    expect(result).toEqual({ success: true });
    expectPaymentCompleted();
  });

  it.each([
    ['missing', undefined],
    ['malformed', 'not-a-signature'],
    ['made with another secret', `t=${NOW_SECONDS},v1=${signatureFor(BODY, 'another-secret')}`],
    ['made for another body', `t=${NOW_SECONDS},v1=${signatureFor('{}', SECRET)}`],
    ['too old', `t=${NOW_SECONDS - 301},v1=${signatureFor(BODY, SECRET, NOW_SECONDS - 301)}`],
  ])('#222 TC3 a request whose signature is not valid changes nothing: %s', async (_case, signature) => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
    const request = Object.assign(Object.create(null), { rawBody: Buffer.from(BODY) });

    await expect(new PaymentsController(service).handleStripeWebhook(request, signature)).rejects.toThrow(
      UnauthorizedException,
    );

    expectNothingChanged();
  });

  it('#222 TC4 one correct signature among several is enough', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
    const header = `t=${NOW_SECONDS},v1=${signatureFor(BODY, 'another-secret')},v1=${signatureFor(BODY, SECRET)}`;

    await service.handleWebhook('stripe', BODY, header);

    expectPaymentCompleted();
  });
});

describe('PaymentsService payments and their confirmation', () => {
  const REFERENCE = 'order-1';
  const ONE_MINUTE_LATER = new Date(NOW.getTime() + 60_000);
  const REQUEST = { invoiceId: 'invoice-1', amount: 500, currency: 'INR', paymentMethod: PaymentMethod.RAZORPAY };
  const ACCEPTED: PaymentGatewayResponse = {
    success: true,
    referenceId: REFERENCE,
    gatewayStatus: 'created',
    rawResponse: { id: REFERENCE },
  };

  let storedPayments: Payment[];
  let invoiceStatus: InvoiceStatus;
  let service: PaymentsService;

  // The two repositories remember what is saved, so that an event works on the payment that was started.
  const payments: Partial<PaymentRepository> = {
    create: async (payment) => {
      const stored = { ...payment, id: 'payment-1', createdAt: NOW, updatedAt: NOW };
      storedPayments.push(stored);
      return stored;
    },
    findByTenant: async () => storedPayments,
    findByReference: async (reference) => storedPayments.find((payment) => payment.referenceNumber === reference) ?? null,
    updateStatus: async (...[, id, status, processedAt]) => {
      storedPayments = storedPayments.map((payment) => (payment.id === id ? { ...payment, status, processedAt } : payment));
      return storedPayments[0];
    },
  };
  const storedInvoice = (): Invoice => Object.assign(Object.create(null), { id: 'invoice-1', totalAmount: 500, status: invoiceStatus });
  const invoices: Partial<InvoiceRepository> = {
    findById: async () => storedInvoice(),
    updateStatus: async (_tenantId, _id, status) => {
      invoiceStatus = status;
      return storedInvoice();
    },
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    storedPayments = [];
    invoiceStatus = InvoiceStatus.Approved;
    const logger = Object.assign(Object.create(null), { setContext: vi.fn(), log: vi.fn(), error: vi.fn() });
    const tenantContext = TenantContext.create({ tenantId: 'tenant-1', userId: 'user-1' });
    service = new PaymentsService(payments as PaymentRepository, invoices as InvoiceRepository, tenantContext, logger);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  function providerAnswers(answer: PaymentGatewayResponse) {
    service.setGateways([{ supports: () => true, processPayment: async () => answer }]);
  }

  it("#252 TC1 an accepted payment waits for the provider's confirmation", async () => {
    providerAnswers(ACCEPTED);

    const payment = await service.processPayment(REQUEST);

    expect(payment).toMatchObject({ status: PaymentStatus.PENDING, referenceNumber: REFERENCE });
    expect(payment.processedAt).toBeUndefined();
    expect(storedPayments).toEqual([payment]);
    expect(invoiceStatus).toBe(InvoiceStatus.Approved);
  });

  it('#252 TC2 a refused payment leaves the invoice unpaid', async () => {
    providerAnswers({ success: false, gatewayStatus: 'refused', rawResponse: {}, error: 'Card declined' });

    const payment = await service.processPayment(REQUEST);

    expect(payment).toMatchObject({ status: PaymentStatus.FAILED, processedAt: NOW });
    expect(storedPayments).toEqual([payment]);
    expect(invoiceStatus).toBe(InvoiceStatus.Approved);
  });

  it.each([
    {
      provider: 'razorpay',
      secretName: 'RAZORPAY_WEBHOOK_SECRET',
      event: { event: 'payment.captured', payload: { payment: { entity: { order_id: REFERENCE } } } },
      sign: (body: string) => createHmac('sha256', SECRET).update(body).digest('hex'),
    },
    {
      provider: 'stripe',
      secretName: 'STRIPE_WEBHOOK_SECRET',
      event: { type: 'payment_intent.succeeded', data: { object: { id: REFERENCE } } },
      sign: (body: string) => {
        const time = ONE_MINUTE_LATER.getTime() / 1000;
        return `t=${time},v1=${signatureFor(body, SECRET, time)}`;
      },
    },
  ])(
    '#252 TC3 the signed event completes a pending payment and its invoice: $provider',
    async ({ provider, secretName, event, sign }) => {
      vi.stubEnv(secretName, SECRET);
      providerAnswers(ACCEPTED);
      await service.processPayment(REQUEST);
      expect(storedPayments[0].status).toBe(PaymentStatus.PENDING);
      expect(invoiceStatus).toBe(InvoiceStatus.Approved);

      vi.setSystemTime(ONE_MINUTE_LATER);
      const body = JSON.stringify(event);
      await service.handleWebhook(provider, body, sign(body));

      expect(storedPayments[0]).toMatchObject({ status: PaymentStatus.COMPLETED, processedAt: ONE_MINUTE_LATER });
      expect(invoiceStatus).toBe(InvoiceStatus.Paid);
    },
  );

  it('#252 TC4 a pending payment is not counted as spent', async () => {
    providerAnswers(ACCEPTED);
    await service.processPayment(REQUEST);

    expect(await service.getFinancialSummary()).toMatchObject({ totalSpend: 0, pendingAmount: 500 });
  });
});
