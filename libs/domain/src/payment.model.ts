export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded'
}

export enum PaymentMethod {
  UPI = 'upi',
  CREDIT_CARD = 'credit_card',
  BANK_TRANSFER = 'bank_transfer',
  CASH = 'cash',
  STRIPE = 'stripe',
  RAZORPAY = 'razorpay'
}

export interface Payment {
  id: string;
  tenantId: string;
  invoiceId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  gatewayResponse?: any;
  processedAt?: Date;
  processedBy?: string; // userId who initiated/processed the payment if manual
  createdAt: Date;
  updatedAt: Date;
}
