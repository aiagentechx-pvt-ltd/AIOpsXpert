import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';

/**
 * Postgres mirror of BullMQ completed/failed jobs.
 *
 * Redis can evict; SOC 2 / ISO 27001 evidence needs durable retention. The
 * scheduler audit-mirror service runs nightly, reads `getJobs(['completed',
 * 'failed'])` from each queue, and inserts here. Retention: 7 years (via
 * archival job, not by this entity directly).
 *
 * `tenant_id` is nullable because scheduler-level jobs (cron dispatchers)
 * are tenant-agnostic; tenant child jobs carry the id. The standard columns are
 * declared here, not inherited, because the tenant base classes make `tenant_id`
 * NOT NULL and TypeORM ignores a subclass's override of an inherited column.
 */
@Entity({ name: 'audit_job_runs' })
@Index('idx_audit_job_runs_queue_time', ['queue', 'startedAt'])
@Index('idx_audit_job_runs_status', ['status'])
@Unique('uq_audit_job_runs_job_id', ['queue', 'jobId'])
export class AuditJobRunEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null;

  @VersionColumn({ name: 'version', default: 1 })
  version!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt?: Date;

  @Column({ name: 'is_deleted', default: false })
  isDeleted!: boolean;

  @Column({ name: 'created_by', type: 'varchar', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'varchar', nullable: true })
  updatedBy?: string;

  @Column({ name: 'job_id', type: 'varchar' })
  jobId!: string;

  @Column({ name: 'queue', type: 'varchar', length: 64 })
  queue!: string;

  @Column({ name: 'job_name', type: 'varchar', length: 128 })
  jobName!: string;

  @Column({ name: 'status', type: 'varchar', length: 16 })
  status!: 'completed' | 'failed';

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz' })
  finishedAt!: Date;

  @Column({ name: 'duration_ms', type: 'integer' })
  durationMs!: number;

  @Column({ name: 'attempts', type: 'integer', default: 1 })
  attempts!: number;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError?: string;

  @Column({ name: 'run_data', type: 'jsonb', nullable: true })
  runData?: Record<string, unknown>;
}
