import { Payment, PaymentStatus } from './payment.model';

export interface PaymentRepository {
  /**
   * Find a payment by its unique ID, strictly filtered by tenantId.
   */
  findById(tenantId: string, id: string): Promise<Payment | null>;

  /**
   * Find all payments for a specific tenant, with optional pagination.
   */
  findByTenant(tenantId: string, options?: { limit?: number; offset?: number }): Promise<Payment[]>;

  /**
   * Find all payments associated with a specific invoice.
   */
  findByInvoice(tenantId: string, invoiceId: string): Promise<Payment[]>;

  /**
   * Find a payment by its gateway reference number across all tenants.
   * Useful for webhooks where tenantId might not be available in the request.
   */
  findByReference(referenceNumber: string): Promise<Payment | null>;

  /**
   * Create a new payment record.
   */
  create(payment: Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Payment>;

  /**
   * Update the status of an existing payment.
   */
  updateStatus(
    tenantId: string,
    id: string,
    status: PaymentStatus,
    processedAt?: Date,
    gatewayResponse?: any
  ): Promise<Payment>;
}
