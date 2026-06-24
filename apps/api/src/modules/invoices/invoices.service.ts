import { Inject, Injectable, Scope } from '@nestjs/common';
import {
  Invoice,
  InvoiceLineItem,
  InvoiceRepository,
  InvoiceStatus,
  INVOICE_REPOSITORY,
  TenantContext,
  EntityNotFoundError,
  InvalidStatusError
} from '@aiopsxpert/domain';
import { CreateInvoiceRequest, SubmitInvoiceRequest, ApproveInvoiceRequest, RejectInvoiceRequest } from '@aiopsxpert/api-contracts';
import { v4 as uuid } from 'uuid';

@Injectable({ scope: Scope.REQUEST })
export class InvoiceService {
  private readonly tenantId: string;

  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly invoiceRepo: InvoiceRepository,
    private readonly tenantContext: TenantContext
  ) {
    this.tenantId = tenantContext.tenantId;
  }

  async listAll(status?: string): Promise<Invoice[]> {
    const invoiceStatus = status ? (status as InvoiceStatus) : undefined;
    return this.invoiceRepo.listAll(this.tenantId, invoiceStatus);
  }

  async listByVendor(vendorId: string): Promise<Invoice[]> {
    return this.invoiceRepo.findByVendor(this.tenantId, vendorId);
  }

  async getInvoice(id: string): Promise<Invoice> {
    const invoice = await this.invoiceRepo.findById(this.tenantId, id);
    if (!invoice) throw new EntityNotFoundError('Invoice', id);
    return invoice;
  }

  async createInvoice(input: CreateInvoiceRequest): Promise<Invoice> {
    const lineItems: InvoiceLineItem[] = (input.lineItems || []).map(li => ({
      id: uuid(),
      tenantId: this.tenantId,
      invoiceId: '', // will be set by repository
      description: li.description,
      quantity: li.quantity,
      unitPrice: li.unitPrice,
      amount: li.quantity * li.unitPrice
    }));

    const totalAmount = lineItems.reduce((sum, li) => sum + li.amount, 0);

    const invoice: Invoice = {
      id: uuid(),
      tenantId: this.tenantId,
      vendorId: input.vendorId,
      contractId: input.contractId,
      invoiceNumber: input.invoiceNumber,
      status: InvoiceStatus.Draft,
      totalAmount,
      currency: input.currency || 'INR',
      attachmentUrl: input.attachmentUrl,
      lineItems,
      createdBy: this.tenantContext.userId || '',
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1
    };

    return this.invoiceRepo.save(invoice);
  }

  async submitInvoice(id: string, input: SubmitInvoiceRequest): Promise<Invoice> {
    const invoice = await this.getInvoice(id);

    if (invoice.status !== InvoiceStatus.Draft) {
      throw new InvalidStatusError('Invoice', invoice.status, 'submit');
    }

    invoice.status = InvoiceStatus.Submitted;
    invoice.submittedAt = new Date();
    invoice.updatedAt = new Date();
    invoice.updatedBy = this.tenantContext.userId || '';

    return this.invoiceRepo.save(invoice);
  }

  async approveInvoice(id: string, input: ApproveInvoiceRequest): Promise<Invoice> {
    const invoice = await this.getInvoice(id);

    if (invoice.status !== InvoiceStatus.Submitted) {
      throw new InvalidStatusError('Invoice', invoice.status, 'approve');
    }

    invoice.status = InvoiceStatus.Approved;
    invoice.approvedAt = new Date();
    invoice.updatedAt = new Date();
    invoice.updatedBy = this.tenantContext.userId || '';

    return this.invoiceRepo.save(invoice);
  }

  async rejectInvoice(id: string, input: RejectInvoiceRequest): Promise<Invoice> {
    const invoice = await this.getInvoice(id);

    if (invoice.status !== InvoiceStatus.Submitted) {
      throw new InvalidStatusError('Invoice', invoice.status, 'reject');
    }

    invoice.status = InvoiceStatus.Rejected;
    invoice.rejectionReason = input.reason;
    invoice.updatedAt = new Date();
    invoice.updatedBy = this.tenantContext.userId || '';

    return this.invoiceRepo.save(invoice);
  }
}
