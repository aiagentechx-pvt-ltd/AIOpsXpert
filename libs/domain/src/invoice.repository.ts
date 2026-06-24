import { Invoice, InvoiceStatus } from './invoice.model';

export interface InvoiceRepository {
  findById(tenantId: string, id: string): Promise<Invoice | null>;
  findByVendor(tenantId: string, vendorId: string): Promise<Invoice[]>;
  findByContract(tenantId: string, contractId: string): Promise<Invoice[]>;
  listAll(tenantId: string, status?: InvoiceStatus): Promise<Invoice[]>;
  save(invoice: Invoice): Promise<Invoice>;
  updateStatus(tenantId: string, id: string, status: InvoiceStatus, notes?: string): Promise<Invoice>;
}

