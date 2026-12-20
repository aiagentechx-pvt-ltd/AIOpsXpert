import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { ProviderMasterEntity } from './provider-master.entity';

/**
 * Platform-level catalog of LLM models. The model id is the natural primary key —
 * Anthropic/OpenAI/etc. model ids are globally unique within a provider, but we
 * scope the PK by provider_id implicitly through the FK so two providers can't
 * coincidentally collide on a model name.
 *
 * `recommended_features` is a text[] (Postgres native array) of AiFeatureKey values.
 * The RoutingTab uses this to suggest sensible defaults when a tenant first sets up
 * a feature — e.g., `claude-haiku-4-5-20251001` is recommended for `summary` because
 * it's cheap and fast; `claude-opus-4-7` for `wo_drafting` when accuracy matters.
 *
 * Deprecated models stay in the catalog (deprecated_at set, is_active false) so
 * existing routing chains keep working; UI suggestion lists filter them out.
 */
@Entity({ name: 'model_master' })
@Index('idx_model_master_provider_active', ['providerId', 'isActive'])
export class ModelMasterEntity {
  @PrimaryColumn({ type: 'varchar', length: 100 })
  id!: string;

  @Column({ name: 'provider_id', type: 'varchar', length: 32 })
  providerId!: string;

  @ManyToOne(() => ProviderMasterEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'provider_id', foreignKeyConstraintName: 'fk_model_master_provider' })
  provider?: ProviderMasterEntity;

  @Column({ name: 'display_name', type: 'varchar', length: 150 })
  displayName!: string;

  @Column({ name: 'input_per_1m_usd', type: 'numeric', precision: 10, scale: 4 })
  inputPer1mUsd!: number;

  @Column({ name: 'output_per_1m_usd', type: 'numeric', precision: 10, scale: 4, default: 0 })
  outputPer1mUsd!: number;

  @Column({ name: 'context_window', type: 'int', nullable: true })
  contextWindow?: number;

  @Column({ type: 'varchar', length: 20, default: 'chat' })
  modality!: string;

  @Column({ name: 'recommended_features', type: 'text', array: true, default: '{}' })
  recommendedFeatures!: string[];

  @Column({ name: 'default_max_tokens', type: 'int', nullable: true })
  defaultMaxTokens?: number;

  @Column({ name: 'default_temperature', type: 'numeric', precision: 3, scale: 2, nullable: true })
  defaultTemperature?: number;

  @Column({ name: 'deprecated_at', type: 'timestamptz', nullable: true })
  deprecatedAt?: Date;

  @Column({ name: 'sort_order', type: 'int', default: 100 })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
