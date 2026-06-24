import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Append-only usage log for every LLM call. Powers cost dashboards, billing
 * reconciliation, and audit trail. Never updated or deleted in normal operation —
 * partition by month (manual or via TimescaleDB hypertable) once the table grows
 * past ~10M rows.
 *
 * Indexed on (tenant_id, created_at DESC) for the Usage tab paginated list and
 * (credential_id, created_at) for the month-to-date cost rollup the router uses.
 */
@Entity({ name: 'tenant_ai_usage_log' })
@Index('idx_tenant_ai_usage_tenant_time', ['tenantId', 'createdAt'])
@Index('idx_tenant_ai_usage_credential_time', ['credentialId', 'createdAt'])
export class TenantAiUsageLogEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'credential_id', type: 'uuid' })
  credentialId!: string;

  @Column({ name: 'feature_key', type: 'varchar', length: 50 })
  featureKey!: string;

  @Column({ name: 'model_id', type: 'varchar', length: 100 })
  modelId!: string;

  @Column({ name: 'prompt_tokens', type: 'int', nullable: true })
  promptTokens?: number;

  @Column({ name: 'completion_tokens', type: 'int', nullable: true })
  completionTokens?: number;

  @Column({ name: 'cost_usd', type: 'numeric', precision: 12, scale: 6, nullable: true })
  costUsd?: number;

  @Column({ name: 'latency_ms', type: 'int', nullable: true })
  latencyMs?: number;

  @Column({ type: 'varchar', length: 20 })
  status!: string;

  @Column({ name: 'request_id', type: 'uuid', nullable: true })
  requestId?: string;

  @Column({ name: 'correlation_id', type: 'varchar', length: 100, nullable: true })
  correlationId?: string;

  @Column({ name: 'trace_id', type: 'varchar', length: 100, nullable: true })
  traceId?: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
