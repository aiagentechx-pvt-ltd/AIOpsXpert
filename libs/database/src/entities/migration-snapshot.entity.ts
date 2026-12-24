import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

/**
 * Snapshot of an entity's state before a migration import wrote to it.
 *
 * Stored for the 30-day rollback window — see Phase 4 hardening review §9.
 * `preState` is null when the row was a *create* (rollback = soft-delete).
 * The combination of `migrationJobId` + `importBatchId` lets the rollback
 * service replay an entire import atomically.
 */
@Entity({ name: 'migration_snapshot' })
@Index('idx_migration_snapshot_job', ['migrationJobId'])
@Index('idx_migration_snapshot_batch', ['importBatchId'])
@Index('idx_migration_snapshot_expiry', ['expiresAt'])
export class MigrationSnapshotEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'migration_job_id', type: 'uuid' })
  migrationJobId!: string;

  @Column({ name: 'import_batch_id', type: 'uuid' })
  importBatchId!: string;

  @Column({ name: 'entity_type', type: 'varchar' })
  entityType!: string;

  @Column({ name: 'entity_id', type: 'varchar' })
  entityId!: string;

  /** Pre-import state; null = the row didn't exist before this import (i.e. was created by it). */
  @Column({ name: 'pre_state', type: 'jsonb', nullable: true })
  preState?: Record<string, unknown> | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;
}
