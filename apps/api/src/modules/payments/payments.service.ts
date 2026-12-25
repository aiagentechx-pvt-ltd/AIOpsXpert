import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { 
  PaymentRepository, 
  PAYMENT_REPOSITORY, 
  INVOICE_REPOSITORY, 
  InvoiceRepository, 
  PaymentStatus, 
  TenantContext, 
  InvoiceStatus, 
  PaymentMethod,
  PaymentGateway,
  EntityNotFoundError,
  InvalidStatusError,
  ValidationError
} from '@aiopsxpert/domain';
import { ProcessPaymentRequest } from '@aiopsxpert/api-contracts';
import { RazorpayConnector } from '@aiopsxpert/integration';
import { v4 as uuidv4 } from 'uuid';
import { StructuredLogger } from '../../common/logger/structured-logger.service';
import { verifyStripeSignature } from './stripe-webhook-signature';

/** The fields this service reads from a Stripe event. */
interface StripeEvent {
  type?: string;
  data?: { object?: { id?: string; metadata?: { orderId?: string } } };
}

/** The fields this service reads from a Razorpay event. */
interface RazorpayEvent {
  event?: string;
  payload?: {
    payment?: { entity?: { order_id?: string } };
    order?: { entity?: { id?: string } };
  };
}

// Only checks signatures here, which needs no API key.
const razorpay = new RazorpayConnector('', '');

@Injectable()
export class PaymentsService {
  private gateways: PaymentGateway[] = [];

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: PaymentRepository,
    @Inject(INVOICE_REPOSITORY)
    private readonly invoiceRepository: InvoiceRepository,
    @Inject(TenantContext)
    private readonly tenantContext: TenantContext,
    private readonly logger: StructuredLogger
  ) {
    this.logger.setContext(PaymentsService.name);
  }

  setGateways(gateways: PaymentGateway[]) {
    this.gateways = gateways;
  }

  async listPayments() {
    return this.paymentRepository.findByTenant(this.tenantContext.tenantId);
  }

  async getFinancialSummary() {
    const payments = await this.paymentRepository.findByTenant(this.tenantContext.tenantId);
    
    let totalSpend = 0;
    let pendingAmount = 0;
    
    payments.forEach(p => {
      if (p.status === PaymentStatus.COMPLETED) {
        totalSpend += p.amount;
      } else if (p.status === PaymentStatus.PENDING || p.status === PaymentStatus.PROCESSING) {
        pendingAmount += p.amount;
      }
    });

    return {
      totalSpend,
      pendingAmount,
      currency: 'USD',
      totalPayments: payments.length
    };
  }

  async getPayment(id: string) {
    const payment = await this.paymentRepository.findById(this.tenantContext.tenantId, id);
    if (!payment) {
      throw new EntityNotFoundError('Payment', id);
    }
    return payment;
  }

  /**
   * Starts the payment of an approved invoice. A payment the provider accepts stays pending, and its invoice unpaid,
   * until the provider's signed event arrives (see `completePayment`).
   */
  async processPayment(request: ProcessPaymentRequest) {
    const tenantId = this.tenantContext.tenantId;
    this.logger.log(`Initiating payment for invoice ${request.invoiceId} using ${request.paymentMethod}`);

    // Verify invoice
    const invoice = await this.invoiceRepository.findById(tenantId, request.invoiceId);
    if (!invoice) {
      throw new EntityNotFoundError('Invoice', request.invoiceId);
    }
    
    if (invoice.status !== InvoiceStatus.Approved) {
      throw new InvalidStatusError('Invoice', invoice.status, 'pay');
    }

    if (request.amount !== invoice.totalAmount) {
      throw new ValidationError('Payment amount must match invoice total amount exactly');
    }

    // Find appropriate gateway
    const gateway = this.gateways.find(g => g.supports(request.paymentMethod as any));
    if (!gateway) {
      throw new ValidationError(`No payment gateway configured for method: ${request.paymentMethod}`);
    }

    // Process payment through gateway
    const gatewayResponse = await gateway.processPayment({
      amount: request.amount,
      currency: request.currency,
      orderId: invoice.id,
      description: `Payment for Invoice ${invoice.id}`,
      customerName: `Tenant ${tenantId}`, // In production, get user details
    });

    const paymentStatus = gatewayResponse.success ? PaymentStatus.PENDING : PaymentStatus.FAILED;
    
    if (gatewayResponse.success) {
      this.logger.log(`Payment accepted, waiting for the provider's confirmation. Reference: ${gatewayResponse.referenceId}`);
    } else {
      this.logger.error(`Payment failed. Gateway error: ${gatewayResponse.error}`, undefined, PaymentsService.name);
    }

    return this.paymentRepository.create({
      tenantId,
      invoiceId: request.invoiceId,
      amount: request.amount,
      currency: request.currency,
      status: paymentStatus,
      paymentMethod: request.paymentMethod as PaymentMethod,
      referenceNumber: gatewayResponse.referenceId,
      gatewayResponse: gatewayResponse.rawResponse,
      // An accepted payment is processed only once the provider confirms it.
      processedAt: gatewayResponse.success ? undefined : new Date(),
      processedBy: this.tenantContext.userId
    });
  }

  /** Takes the raw request body, because the providers sign that exact text. */
  async handleWebhook(provider: string, rawBody: string, signature: string | undefined) {
    this.logger.log(`Received webhook from ${provider}`);

    if (provider === 'razorpay') return this.handleRazorpayWebhook(rawBody, signature);
    if (provider === 'stripe') return this.handleStripeWebhook(rawBody, signature);

    throw new ValidationError(`Unsupported webhook provider: ${provider}`);
  }

  private async handleRazorpayWebhook(rawBody: string, signature: string | undefined) {
    this.assertSignedByRazorpay(rawBody, signature);

    const event: RazorpayEvent = JSON.parse(rawBody);
    if (event.event !== 'payment.captured' && event.event !== 'order.paid') return { success: true };

    const orderId = event.payload?.payment?.entity?.order_id || event.payload?.order?.entity?.id;
    if (!orderId) return { success: true };

    await this.completePayment(orderId, event, 'Payment processed via Razorpay webhook');
    return { success: true };
  }

  /** An event for an order without a stored payment changes nothing. The tenant comes from the stored payment. */
  private async completePayment(orderId: string, event: RazorpayEvent | StripeEvent, reason: string): Promise<void> {
    const payment = await this.paymentRepository.findByReference(orderId);
    if (!payment) return;

    await this.paymentRepository.updateStatus(payment.tenantId, payment.id, PaymentStatus.COMPLETED, new Date(), event);
    await this.invoiceRepository.updateStatus(payment.tenantId, payment.invoiceId, InvoiceStatus.Paid, reason);
  }

  /** Rejects the request with 401 unless its signature was made with RAZORPAY_WEBHOOK_SECRET. */
  private assertSignedByRazorpay(rawBody: string, signature: string | undefined): void {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      this.logger.error('RAZORPAY_WEBHOOK_SECRET is not set: every Razorpay webhook request is rejected', undefined, PaymentsService.name);
      throw new UnauthorizedException('Webhook is not configured');
    }
    if (!signature || !razorpay.verifyWebhookSignature(rawBody, signature, secret)) {
      throw new UnauthorizedException('Invalid signature');
    }
  }

  private async handleStripeWebhook(rawBody: string, signature: string | undefined) {
    this.assertSignedByStripe(rawBody, signature);

    const event: StripeEvent = JSON.parse(rawBody);
    if (event.type !== 'payment_intent.succeeded') return { success: true };

    const orderId = event.data?.object?.metadata?.orderId || event.data?.object?.id;
    if (!orderId) return { success: true };

    await this.completePayment(orderId, event, 'Payment processed via Stripe webhook');
    return { success: true };
  }

  /** Rejects the request with 401 unless its signature was made with STRIPE_WEBHOOK_SECRET. */
  private assertSignedByStripe(rawBody: string, signature: string | undefined): void {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      this.logger.error('STRIPE_WEBHOOK_SECRET is not set: every Stripe webhook request is rejected', undefined, PaymentsService.name);
      throw new UnauthorizedException('Webhook is not configured');
    }
    if (!signature || !verifyStripeSignature({ rawBody, signatureHeader: signature, secret, now: new Date() })) {
      throw new UnauthorizedException('Invalid signature');
    }
  }
}
