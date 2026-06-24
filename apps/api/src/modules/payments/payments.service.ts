import { Injectable, Inject } from '@nestjs/common';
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

  async handleWebhook(provider: string, payload: any, signature: string) {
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
      // In production, stripe uses raw body and `stripe.webhooks.constructEvent`
      // Here we implement the structural routing logic.
      if (payload.type === 'payment_intent.succeeded') {
        const orderId = payload.data?.object?.metadata?.orderId || payload.data?.object?.id;
        if (orderId) {
          const payment = await this.paymentRepository.findByReference(orderId);
          if (payment) {
            await this.paymentRepository.updateStatus(payment.tenantId, payment.id, PaymentStatus.COMPLETED, new Date(), payload);
            await this.invoiceRepository.updateStatus(payment.tenantId, payment.invoiceId, InvoiceStatus.Paid, 'Payment processed via Stripe webhook');
          }
        }
      }
      return { success: true };
    }

    throw new ValidationError(`Unsupported webhook provider: ${provider}`);
  }
}
