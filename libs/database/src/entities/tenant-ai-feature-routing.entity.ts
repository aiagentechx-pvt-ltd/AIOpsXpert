import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { TenantAiCredentialEntity } from './tenant-ai-credential.entity';

/**
 * Per-tenant feature → credential mapping with priority-based fallback.
 *
 * Composite primary key (tenant_id, feature_key, priority) so the same feature can
 * have multiple priority entries forming a fallback chain. The router loads the
 * chain ordered ASC by priority and walks it on retryable failures.
 *
 * Not a BaseTenantEntity because there's no `id` UUID — the composite key IS the
 * identity. No soft-delete: routing is replaced atomically per feature.
 */
@Entity({ name: 'tenant_ai_feature_routing' })
@Index('idx_tenant_ai_routing_tenant_feature', ['tenantId', 'featureKey'])
export class TenantAiFeatureRoutingEntity {
  @PrimaryColumn({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @PrimaryColumn({ name: 'feature_key', type: 'varchar', length: 50 })
  featureKey!: string;

  @PrimaryColumn({ type: 'int' })
  priority!: number;

  @Column({ name: 'credential_id', type: 'uuid' })
  credentialId!: string;

  @ManyToOne(() => TenantAiCredentialEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'credential_id', foreignKeyConstraintName: 'fk_tenant_ai_routing_credential' })
  credential?: TenantAiCredentialEntity;

  @Column({ name: 'model_id', type: 'varchar', length: 100 })
  modelId!: string;

  @Column({ name: 'max_tokens', type: 'int', nullable: true })
  maxTokens?: number;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true })
  temperature?: number;
}
