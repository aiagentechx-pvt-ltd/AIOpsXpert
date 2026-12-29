import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { VendorBankAccountStatus } from '@aiopsxpert/domain';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { VendorEntity } from './contract.entity';

/** A bank account of a vendor. The account number is stored encrypted. */
@Entity({ name: 'vendor_bank_account' })
@Index('uq_vendor_bank_account_active', ['tenantId', 'vendorId'], { unique: true, where: `"status" = 'active'` })
@Index('uq_vendor_bank_account_pending', ['tenantId', 'vendorId'], { unique: true, where: `"status" = 'pending'` })
export class VendorBankAccountEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id', foreignKeyConstraintName: 'FK_vendor_bank_account_vendor' })
  vendor?: VendorEntity;

  @Column({ name: 'holder_name' })
  holderName!: string;

  @Column()
  ifsc!: string;

  @Column({ name: 'account_number', type: 'bytea' })
  accountNumber!: Buffer;

  @Column({ name: 'account_number_wrapped_key', type: 'bytea' })
  accountNumberWrappedKey!: Buffer;

  @Column({ name: 'account_last_four' })
  accountLastFour!: string;

  @Column({ type: 'enum', enum: VendorBankAccountStatus })
  status!: VendorBankAccountStatus;

  @Column({ name: 'entered_by' })
  enteredBy!: string;

  @Column({ name: 'decided_by', type: 'varchar', nullable: true })
  decidedBy!: string | null;

  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt!: Date | null;

  /** Id of our `tenant_payout_account` in which `providerFundAccountId` was created. */
  @Column({ name: 'provider_payout_account_id', type: 'uuid', nullable: true })
  providerPayoutAccountId!: string | null;

  @Column({ name: 'provider_fund_account_id', type: 'varchar', nullable: true })
  providerFundAccountId!: string | null;
}
