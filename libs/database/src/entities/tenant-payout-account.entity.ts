import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

/** A payout provider account a tenant pays its vendors from. The secrets and the account number are stored encrypted. */
@Entity({ name: 'tenant_payout_account' })
@Index('uq_tenant_payout_account_active', ['tenantId'], { unique: true, where: '"is_active" = true' })
export class TenantPayoutAccountEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'key_id' })
  keyId!: string;

  /** Null once the account is removed. */
  @Column({ name: 'key_secret', type: 'bytea', nullable: true })
  keySecret!: Buffer | null;

  @Column({ name: 'key_secret_wrapped_key', type: 'bytea', nullable: true })
  keySecretWrappedKey!: Buffer | null;

  @Column({ name: 'webhook_secret', type: 'bytea' })
  webhookSecret!: Buffer;

  @Column({ name: 'webhook_secret_wrapped_key', type: 'bytea' })
  webhookSecretWrappedKey!: Buffer;

  @Column({ name: 'account_number', type: 'bytea' })
  accountNumber!: Buffer;

  @Column({ name: 'account_number_wrapped_key', type: 'bytea' })
  accountNumberWrappedKey!: Buffer;

  @Column({ name: 'account_last_four' })
  accountLastFour!: string;

  @Column({ name: 'is_active' })
  isActive!: boolean;

  @Column({ name: 'tested_at', type: 'timestamptz', nullable: true })
  testedAt!: Date | null;
}
