import { PaymentGateway, PaymentGatewayRequest, PaymentGatewayResponse, PaymentMethod } from '@aiopsxpert/domain';

export class RazorpayGateway implements PaymentGateway {
  constructor(private readonly apiKey: string, private readonly apiSecret: string) {}

  supports(method: PaymentMethod): boolean {
    return [PaymentMethod.RAZORPAY, PaymentMethod.UPI].includes(method);
  }

  async processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse> {
    // In production: const razorpay = new Razorpay({ key_id: this.apiKey, key_secret: this.apiSecret });
    // await razorpay.payments.capture(...) or similar
    
    console.log('[Razorpay] Processing payment for order:', request.orderId);
    
    return {
      success: true,
      referenceId: `rzp_pay_${Math.random().toString(36).substring(7)}`,
      gatewayStatus: 'captured',
      rawResponse: { gateway: 'Razorpay', amount: request.amount }
    };
  }
}

export class StripeGateway implements PaymentGateway {
  constructor(private readonly apiKey: string) {}

  supports(method: PaymentMethod): boolean {
    return [PaymentMethod.STRIPE, PaymentMethod.CREDIT_CARD].includes(method);
  }

  async processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse> {
    // In production: const stripe = require('stripe')(this.apiKey);
    // await stripe.paymentIntents.create(...)
    
    console.log('[Stripe] Processing payment for order:', request.orderId);
    
    return {
      success: true,
      referenceId: `ch_${Math.random().toString(36).substring(7)}`,
      gatewayStatus: 'succeeded',
      rawResponse: { gateway: 'Stripe', amount: request.amount }
    };
  }
}
