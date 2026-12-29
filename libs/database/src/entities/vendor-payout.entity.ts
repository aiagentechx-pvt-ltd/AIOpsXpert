import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { VendorPayoutStatus } from '@aiopsxpert/domain';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { InvoiceEntity } from './invoice.entity';
import { TenantPayoutAccountEntity } from './tenant-payout-account.entity';
import { VendorBankAccountEntity } from './vendor-bank-account.entity';

/** One attempt to pay an invoice through the tenant's payout provider account. */
@Entity({ name: 'vendor_payout' })
@Index('idx_vendor_payout_tenant_invoice', ['tenantId', 'invoiceId'])
@Index('uq_vendor_payout_open', ['tenantId', 'invoiceId'], { unique: true, where: `"status" IN ('requested', 'processing')` })
@Index('uq_vendor_payout_provider_payout', ['payoutAccountId', 'providerPayoutId'], { unique: true })
export class VendorPayoutEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'invoice_id', type: 'uuid' })
  invoiceId!: string;

  @ManyToOne(() => InvoiceEntity)
  @JoinColumn({ name: 'invoice_id', foreignKeyConstraintName: 'FK_vendor_payout_invoice' })
  invoice?: InvoiceEntity;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @Column({ name: 'vendor_bank_account_id', type: 'uuid' })
  vendorBankAccountId!: string;

  @ManyToOne(() => VendorBankAccountEntity)
  @JoinColumn({ name: 'vendor_bank_account_id', foreignKeyConstraintName: 'FK_vendor_payout_vendor_bank_account' })
  vendorBankAccount?: VendorBankAccountEntity;

  @Column({ name: 'payout_account_id', type: 'uuid' })
  payoutAccountId!: string;

  @ManyToOne(() => TenantPayoutAccountEntity)
  @JoinColumn({ name: 'payout_account_id', foreignKeyConstraintName: 'FK_vendor_payout_payout_account' })
  payoutAccount?: TenantPayoutAccountEntity;

  /** The database driver returns a `bigint` as text. */
  @Column({ name: 'amount_paise', type: 'bigint' })
  amountPaise!: string;

  @Column()
  currency!: string;

  @Column({ type: 'enum', enum: VendorPayoutStatus })
  status!: VendorPayoutStatus;

  @Column({ name: 'provider_payout_id', type: 'varchar', nullable: true })
  providerPayoutId!: string | null;

  @Column({ name: 'failure_reason', type: 'varchar', nullable: true })
  failureReason!: string | null;

  @Column({ name: 'released_by' })
  releasedBy!: string;

  @Column({ name: 'released_at', type: 'timestamptz' })
  releasedAt!: Date;

  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt!: Date | null;
}
