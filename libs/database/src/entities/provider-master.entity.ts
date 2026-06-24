import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Platform-level catalog of supported LLM providers. NOT tenant-scoped — every tenant
 * sees the same list. Seeded by migration; can be extended by future migrations when
 * a new provider adapter ships.
 *
 * Reading is cached at the API layer (TTL 5 min) since rows change rarely. Updates
 * publish an `ai.catalog.changed` event to invalidate the cache fleet-wide.
 */
@Entity({ name: 'provider_master' })
export class ProviderMasterEntity {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id!: string;

  @Column({ name: 'display_name', type: 'varchar', length: 100 })
  displayName!: string;

  @Column({ name: 'adapter_class', type: 'varchar', length: 64 })
  adapterClass!: string;

  @Column({ name: 'default_endpoint', type: 'varchar', length: 500, nullable: true })
  defaultEndpoint?: string;

  @Column({ name: 'supports_streaming', type: 'boolean', default: true })
  supportsStreaming!: boolean;

  @Column({ name: 'supports_tools', type: 'boolean', default: false })
  supportsTools!: boolean;

  @Column({ name: 'supports_embeddings', type: 'boolean', default: false })
  supportsEmbeddings!: boolean;

  @Column({ name: 'requires_endpoint', type: 'boolean', default: false })
  requiresEndpoint!: boolean;

  @Column({ name: 'doc_url', type: 'varchar', length: 500, nullable: true })
  docUrl?: string;

  @Column({ name: 'logo_url', type: 'varchar', length: 500, nullable: true })
  logoUrl?: string;

  @Column({ name: 'sort_order', type: 'int', default: 100 })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
