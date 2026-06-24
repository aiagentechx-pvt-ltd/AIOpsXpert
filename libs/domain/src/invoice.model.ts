import { TenantScoped } from './interfaces';

export enum InvoiceStatus {
  Draft = 'draft',
  Submitted = 'submitted',
  Approved = 'approved',
  Rejected = 'rejected',
  Paid = 'paid'
}

export interface InvoiceLineItem extends TenantScoped {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Invoice extends TenantScoped {
  id: string;
  vendorId: string;
  contractId?: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  totalAmount: number;
  currency: string;
  attachmentUrl?: string;
  submittedAt?: Date;
  approvedAt?: Date;
  paidAt?: Date;
  rejectionReason?: string;
  lineItems?: InvoiceLineItem[];
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}
