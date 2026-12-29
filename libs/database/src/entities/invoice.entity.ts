import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { InvoiceStatus } from '@aiopsxpert/domain';

@Entity({ name: 'invoice' })
// Invoice numbers are unique per tenant, not globally — see migration 1782000070000.
@Index('uq_invoice_tenant_number', ['tenantId', 'invoiceNumber'], {
  unique: true,
  where: '"is_deleted" = false',
})
export class InvoiceEntity extends BaseTenantEntity {

  @Index()
  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @Column({ name: 'contract_id', type: 'uuid', nullable: true })
  contractId?: string;

  @Column({ name: 'invoice_number' })
  invoiceNumber!: string;

  @Index()
  @Column({ name: 'status', type: 'enum', enum: InvoiceStatus, default: InvoiceStatus.Draft })
  status!: InvoiceStatus;

  @Column({ name: 'total_amount', type: 'numeric', precision: 14, scale: 2, default: 0 })
  totalAmount!: number;

  @Column({ name: 'currency', length: 3, default: 'INR' })
  currency!: string;

  @Column({ name: 'attachment_url', nullable: true })
  attachmentUrl?: string;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt?: Date;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'approved_by', nullable: true })
  approvedBy?: string;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt?: Date;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason?: string;
}
