import { Inject, Injectable, Scope } from '@nestjs/common';
import {
  Invoice,
  InvoiceLineItem,
  InvoiceRepository,
  InvoiceStatus,
  INVOICE_REPOSITORY,
  TenantContext,
  EntityNotFoundError,
  InvalidStatusError,
  UnauthorizedError,
} from '@aiopsxpert/domain';
import {
  CreateInvoiceRequest,
  SubmitInvoiceRequest,
  ApproveInvoiceRequest,
  RejectInvoiceRequest,
} from '@aiopsxpert/api-contracts';
import { v4 as uuid } from 'uuid';
import { AppAuditService } from '../audit/app-audit.service';

const AUDIT_ENTITY_TYPE = 'INVOICE';

interface InvoiceDecision {
  action: 'APPROVED' | 'REJECTED';
  byUserId: string;
  before: Invoice;
  after: Invoice;
}

@Injectable({ scope: Scope.REQUEST })
export class InvoiceService {
  private readonly tenantId: string;

  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly invoiceRepo: InvoiceRepository,
    private readonly auditService: AppAuditService,
    private readonly tenantContext: TenantContext,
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
    const lineItems: InvoiceLineItem[] = (input.lineItems || []).map((li) => ({
      id: uuid(),
      tenantId: this.tenantId,
      invoiceId: '', // will be set by repository
      description: li.description,
      quantity: li.quantity,
      unitPrice: li.unitPrice,
      amount: li.quantity * li.unitPrice,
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
      version: 1,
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

  /** Approves a submitted invoice in the name of the signed-in user and writes one audit entry. */
  async approveInvoice(id: string, input: ApproveInvoiceRequest): Promise<Invoice> {
    const byUserId = this.signedInUserId();
    const invoice = await this.getInvoice(id);

    if (invoice.status !== InvoiceStatus.Submitted) {
      throw new InvalidStatusError('Invoice', invoice.status, 'approve');
    }

    const now = new Date();
    return this.saveAndAudit({
      action: 'APPROVED',
      byUserId,
      before: invoice,
      after: {
        ...invoice,
        status: InvoiceStatus.Approved,
        approvedAt: now,
        approvedBy: byUserId,
        updatedAt: now,
        updatedBy: byUserId,
      },
    });
  }

  /** Rejects a submitted invoice in the name of the signed-in user and writes one audit entry. */
  async rejectInvoice(id: string, input: RejectInvoiceRequest): Promise<Invoice> {
    const byUserId = this.signedInUserId();
    const invoice = await this.getInvoice(id);

    if (invoice.status !== InvoiceStatus.Submitted) {
      throw new InvalidStatusError('Invoice', invoice.status, 'reject');
    }

    return this.saveAndAudit({
      action: 'REJECTED',
      byUserId,
      before: invoice,
      after: {
        ...invoice,
        status: InvoiceStatus.Rejected,
        rejectionReason: input.reason,
        updatedAt: new Date(),
        updatedBy: byUserId,
      },
    });
  }

  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('Deciding an invoice needs a signed-in user: the token carries no user id');
    }
    return userId;
  }

  private async saveAndAudit(decision: InvoiceDecision): Promise<Invoice> {
    const saved = await this.invoiceRepo.save(decision.after);
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: decision.after.id,
      action: decision.action,
      oldValue: { status: decision.before.status },
      newValue: { status: decision.after.status },
      context: {
        tenantId: this.tenantId,
        performedBy: decision.byUserId,
        requestId: this.tenantContext.requestId,
        correlationId: this.tenantContext.correlationId,
        traceId: this.tenantContext.traceId,
      },
    });
    return saved;
  }
}
