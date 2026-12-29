import { describe, expect, it } from 'vitest';
import { AuditEngine } from '@aiopsxpert/audit';
import {
  Invoice,
  InvoiceRepository,
  InvoiceStatus,
  InvalidStatusError,
  TenantContext,
  UnauthorizedError,
} from '@aiopsxpert/domain';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { InvoiceService } from './invoices.service';

const TENANT_ID = 'tenant-a';
const APPROVER_ID = 'user-approver';
const INVOICE_ID = 'invoice-1';

/** Stores and returns copies, like a database, so a change that is not saved stays invisible. */
class InMemoryInvoiceRepository implements InvoiceRepository {
  constructor(private stored: Invoice) {}

  async findById(tenantId: string, id: string): Promise<Invoice | null> {
    return this.stored.tenantId === tenantId && this.stored.id === id ? { ...this.stored } : null;
  }

  async save(invoice: Invoice): Promise<Invoice> {
    this.stored = { ...invoice };
    return { ...invoice };
  }

  current(): Invoice {
    return { ...this.stored };
  }

  findByVendor = notUsedHere;
  findByContract = notUsedHere;
  listAll = notUsedHere;
  updateStatus = notUsedHere;
  reopen = notUsedHere;
}

async function notUsedHere(): Promise<never> {
  throw new Error('Deciding an invoice does not need this method');
}

function invoiceIn(status: InvoiceStatus): Invoice {
  return {
    id: INVOICE_ID,
    tenantId: TENANT_ID,
    vendorId: 'vendor-1',
    invoiceNumber: 'INV-1',
    status,
    totalAmount: 1200,
    currency: 'INR',
    createdBy: 'user-clerk',
    createdAt: new Date('2026-12-01T08:00:00Z'),
    updatedAt: new Date('2026-12-01T08:00:00Z'),
    version: 1,
  };
}

function setUp({ status = InvoiceStatus.Submitted, userId }: { status?: InvoiceStatus; userId?: string }) {
  const invoiceRepo = new InMemoryInvoiceRepository(invoiceIn(status));
  const auditLogRepo = new InMemoryAuditLogRepository();
  const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
  const service = new InvoiceService(
    invoiceRepo,
    auditService,
    TenantContext.create({ tenantId: TENANT_ID, userId, requestId: 'request-1' }),
  );
  return { service, invoiceRepo, auditLogRepo };
}

const DECISIONS = [
  {
    action: 'APPROVED',
    newStatus: InvoiceStatus.Approved,
    decide: (service: InvoiceService) => service.approveInvoice(INVOICE_ID, {}),
  },
  {
    action: 'REJECTED',
    newStatus: InvoiceStatus.Rejected,
    decide: (service: InvoiceService) => service.rejectInvoice(INVOICE_ID, { reason: 'Wrong amount' }),
  },
];

const STATUSES_NOT_SUBMITTED = Object.values(InvoiceStatus).filter((status) => status !== InvoiceStatus.Submitted);

describe('InvoiceService decisions', () => {
  it('#285 TC2 the approver comes from the token', async () => {
    const { service, invoiceRepo } = setUp({ userId: APPROVER_ID });

    await service.approveInvoice(INVOICE_ID, {});

    expect(invoiceRepo.current()).toMatchObject({
      status: InvoiceStatus.Approved,
      approvedAt: expect.any(Date),
      approvedBy: APPROVER_ID,
      updatedBy: APPROVER_ID,
    });
  });

  it('#285 a rejected invoice keeps the reason and has no approver', async () => {
    const { service, invoiceRepo } = setUp({ userId: APPROVER_ID });

    await service.rejectInvoice(INVOICE_ID, { reason: 'Wrong amount' });

    const rejected = invoiceRepo.current();
    expect(rejected).toMatchObject({
      status: InvoiceStatus.Rejected,
      rejectionReason: 'Wrong amount',
      updatedBy: APPROVER_ID,
    });
    expect(rejected.approvedBy).toBeUndefined();
  });

  it.each(DECISIONS)('#285 TC3 a decision writes one audit entry: $action', async ({ action, newStatus, decide }) => {
    const { service, auditLogRepo } = setUp({ userId: APPROVER_ID });

    await decide(service);

    expect(auditLogRepo.saved).toHaveLength(1);
    expect(auditLogRepo.saved[0]).toMatchObject({
      tenantId: TENANT_ID,
      entityType: 'INVOICE',
      entityId: INVOICE_ID,
      action,
      userId: APPROVER_ID,
      changes: { old: { status: InvoiceStatus.Submitted }, new: { status: newStatus } },
    });
  });

  it('#285 TC4 an approver named in the body does not count', async () => {
    const { service, invoiceRepo, auditLogRepo } = setUp({ userId: APPROVER_ID });
    const body = { reason: 'As agreed', approvedBy: 'user-other', performedBy: 'user-other' };

    await service.approveInvoice(INVOICE_ID, body);

    expect(invoiceRepo.current().approvedBy).toBe(APPROVER_ID);
    expect(auditLogRepo.saved.map((entry) => entry.userId)).toEqual([APPROVER_ID]);
  });

  it('#285 TC4 a user named in the body of a rejection does not count', async () => {
    const { service, invoiceRepo, auditLogRepo } = setUp({ userId: APPROVER_ID });
    const body = { reason: 'Wrong amount', approvedBy: 'user-other', performedBy: 'user-other' };

    await service.rejectInvoice(INVOICE_ID, body);

    expect(invoiceRepo.current().approvedBy).toBeUndefined();
    expect(auditLogRepo.saved.map((entry) => entry.userId)).toEqual([APPROVER_ID]);
  });

  describe.each(DECISIONS)('$action', ({ decide }) => {
    it.each(STATUSES_NOT_SUBMITTED)('#285 TC5 an invoice in status %s is not decided', async (status) => {
      const { service, invoiceRepo, auditLogRepo } = setUp({ status, userId: APPROVER_ID });

      await expect(decide(service)).rejects.toBeInstanceOf(InvalidStatusError);

      expect(invoiceRepo.current()).toEqual(invoiceIn(status));
      expect(auditLogRepo.saved).toEqual([]);
    });

    it('#285 a token without a user id decides nothing', async () => {
      const { service, invoiceRepo, auditLogRepo } = setUp({ userId: undefined });

      await expect(decide(service)).rejects.toBeInstanceOf(UnauthorizedError);

      expect(invoiceRepo.current()).toEqual(invoiceIn(InvoiceStatus.Submitted));
      expect(auditLogRepo.saved).toEqual([]);
    });
  });
});
