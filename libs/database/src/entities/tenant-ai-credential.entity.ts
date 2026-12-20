import { Column, Entity, Index, Unique } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

/**
 * Per-tenant LLM provider credential. `api_key_ciphertext` is envelope-encrypted —
 * the plaintext never touches the database. See libs/ai/src/encryption.ts.
 */
@Entity({ name: 'tenant_ai_credential' })
@Unique('uq_tenant_ai_credential_label', ['tenantId', 'provider', 'accountLabel'])
@Index('idx_tenant_ai_credential_active', ['tenantId', 'isActive'])
export class TenantAiCredentialEntity extends BaseTenantTimestamptzEntity {
  @Column({ type: 'varchar', length: 32 })
  provider!: string;

  @Column({ name: 'account_label', type: 'varchar', length: 100, nullable: true })
  accountLabel?: string;

  @Column({ name: 'api_key_ciphertext', type: 'bytea' })
  apiKeyCiphertext!: Buffer;

  @Column({ name: 'endpoint_url', type: 'varchar', length: 500, nullable: true })
  endpointUrl?: string;

  @Column({ name: 'organization_id', type: 'varchar', length: 200, nullable: true })
  organizationId?: string;

  @Column({ name: 'is_byok', type: 'boolean', default: false })
  isByok!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'cost_cap_monthly', type: 'numeric', precision: 12, scale: 2, nullable: true })
  costCapMonthly?: number;

  @Column({ name: 'rotated_at', type: 'timestamptz', nullable: true })
  rotatedAt?: Date;
}
