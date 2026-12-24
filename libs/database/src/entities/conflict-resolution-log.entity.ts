import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

/**
 * Append-only log of how each sync conflict (server vs local) was resolved.
 *
 * The mobile client shows a 3-way merge UI when the server returns 409; the
 * user's decision is POSTed here so audit can reconstruct it. Force overwrites
 * require a `reason` — the API rejects the request otherwise.
 */
@Entity({ name: 'conflict_resolution_log' })
@Index('idx_conflict_log_entity', ['tenantId', 'entityType', 'entityId'])
export class ConflictResolutionLogEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'entity_type', type: 'varchar', length: 64 })
  entityType!: string;

  @Column({ name: 'entity_id', type: 'varchar' })
  entityId!: string;

  @Column({ name: 'decision', type: 'varchar', length: 16 })
  decision!: string;

  @Column({ name: 'reason', type: 'text', nullable: true })
  reason?: string;

  @Column({ name: 'decided_by', type: 'varchar' })
  decidedBy!: string;

  @Column({ name: 'decided_at', type: 'timestamptz' })
  decidedAt!: Date;

  @Column({ name: 'server_state', type: 'jsonb' })
  serverState!: Record<string, unknown>;

  @Column({ name: 'local_state', type: 'jsonb' })
  localState!: Record<string, unknown>;
}
