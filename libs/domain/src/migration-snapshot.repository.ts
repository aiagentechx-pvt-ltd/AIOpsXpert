export const MIGRATION_SNAPSHOT_REPOSITORY = 'MIGRATION_SNAPSHOT_REPOSITORY';

export interface MigrationSnapshot {
  id: string;
  tenantId: string;
  migrationJobId: string;
  importBatchId: string;
  entityType: string;
  entityId: string;
  /** Null = the row was created by this import (rollback = soft-delete). */
  preState: Record<string, unknown> | null;
  createdAt: Date;
  expiresAt: Date;
}

export interface MigrationSnapshotRepository {
  saveMany(snapshots: MigrationSnapshot[]): Promise<MigrationSnapshot[]>;
  findByJob(tenantId: string, migrationJobId: string): Promise<MigrationSnapshot[]>;
  /** Returns the oldest snapshot's createdAt for this job, or null if none exist. */
  oldestForJob(tenantId: string, migrationJobId: string): Promise<Date | null>;
  deleteByJob(tenantId: string, migrationJobId: string): Promise<number>;
}
