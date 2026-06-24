import { PaymentMethod } from './payment.model';

export interface PaymentGatewayRequest {
  amount: number;
  currency: string;
  orderId: string;
  description?: string;
  customerName?: string;
  customerEmail?: string;
}

export interface PaymentGatewayResponse {
  success: boolean;
  referenceId?: string;
  gatewayStatus: string;
  rawResponse: any;
  error?: string;
}

export interface PaymentGateway {
  supports(method: PaymentMethod): boolean;
  processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse>;
}
