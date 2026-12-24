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
  ValidationError,
  GatewayError
} from '@aiopsxpert/domain';
import { ProcessPaymentRequest } from '@aiopsxpert/api-contracts';
import { v4 as uuidv4 } from 'uuid';
import { StructuredLogger } from '../../common/logger/structured-logger.service';
import { verifyStripeSignature } from './stripe-webhook-signature';

/** The fields this service reads from a Stripe event. */
interface StripeEvent {
  type?: string;
  data?: { object?: { id?: string; metadata?: { orderId?: string } } };
}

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

    const paymentStatus = gatewayResponse.success ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;
    
    if (gatewayResponse.success) {
      this.logger.log(`Payment successful. Reference: ${gatewayResponse.referenceId}`);
    } else {
      this.logger.error(`Payment failed. Gateway error: ${gatewayResponse.error}`, undefined, PaymentsService.name);
    }

    const payment = await this.paymentRepository.create({
      tenantId,
      invoiceId: request.invoiceId,
      amount: request.amount,
      currency: request.currency,
      status: paymentStatus,
      paymentMethod: request.paymentMethod as PaymentMethod,
      referenceNumber: gatewayResponse.referenceId,
      gatewayResponse: gatewayResponse.rawResponse,
      processedAt: new Date(),
      processedBy: this.tenantContext.userId
    });

    if (paymentStatus === PaymentStatus.COMPLETED) {
      await this.invoiceRepository.updateStatus(tenantId, invoice.id, InvoiceStatus.Paid, 'Payment processed successfully');
    }

    return payment;
  }

  /**
   * For Stripe the payload is the raw request body, because Stripe signs that exact text.
   * For Razorpay it is the parsed body.
   */
  async handleWebhook(provider: string, payload: any, signature: string | undefined) {
    this.logger.log(`Received webhook from ${provider}`);
    const crypto = require('crypto');

    if (provider === 'razorpay') {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) throw new ValidationError('RAZORPAY_WEBHOOK_SECRET is not configured');
      // Express might have parsed it to object. We need string for crypto
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
      
      const expectedSignature = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
      
      if (expectedSignature !== signature) {
        this.logger.error('Invalid Razorpay signature', undefined, PaymentsService.name);
        throw new GatewayError('Invalid webhook signature');
      }

      if (payload.event === 'payment.captured' || payload.event === 'order.paid') {
        const orderId = payload.payload?.payment?.entity?.order_id || payload.payload?.order?.entity?.id;
        if (orderId) {
          const payment = await this.paymentRepository.findByReference(orderId);
          if (payment) {
            await this.paymentRepository.updateStatus(payment.tenantId, payment.id, PaymentStatus.COMPLETED, new Date(), payload);
            await this.invoiceRepository.updateStatus(payment.tenantId, payment.invoiceId, InvoiceStatus.Paid, 'Payment processed via Razorpay webhook');
          }
        }
      }
      return { success: true };

    } else if (provider === 'stripe') {
      return this.handleStripeWebhook(payload, signature);
    }

    throw new ValidationError(`Unsupported webhook provider: ${provider}`);
  }

  private async handleStripeWebhook(rawBody: string, signature: string | undefined) {
    this.assertSignedByStripe(rawBody, signature);

    const event: StripeEvent = JSON.parse(rawBody);
    if (event.type !== 'payment_intent.succeeded') return { success: true };

    const orderId = event.data?.object?.metadata?.orderId || event.data?.object?.id;
    if (!orderId) return { success: true };

    const payment = await this.paymentRepository.findByReference(orderId);
    if (!payment) return { success: true };

    await this.paymentRepository.updateStatus(payment.tenantId, payment.id, PaymentStatus.COMPLETED, new Date(), event);
    await this.invoiceRepository.updateStatus(payment.tenantId, payment.invoiceId, InvoiceStatus.Paid, 'Payment processed via Stripe webhook');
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
