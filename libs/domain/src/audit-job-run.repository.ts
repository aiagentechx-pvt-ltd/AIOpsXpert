/**
 * Domain interface for the audit-job-run aggregate.
 *
 * Audit-job-run is the Postgres mirror of BullMQ completed/failed jobs (Redis
 * is ephemeral; SOC 2 / ISO 27001 need durable evidence). The application
 * service depends on this interface, not on TypeORM directly — per AGENTS.md
 * "Do not expose TypeORM entities, `Repository<T>`, ... outside `libs/database`".
 */

export interface AuditJobRun {
  id: string;
  tenantId?: string | null;
  jobId: string;
  queue: string;
  jobName: string;
  status: 'completed' | 'failed';
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  attempts: number;
  lastError?: string;
  runData?: Record<string, unknown>;
}

export interface AuditJobRunRepository {
  /**
   * Bulk-insert mirrored job runs. Implementations MUST be idempotent on
   * `(queue, jobId)` — re-running the mirror over the same window is safe.
   */
  saveMany(rows: AuditJobRun[]): Promise<{ inserted: number }>;

  /** For SOC 2 evidence dumps and Bull Board cross-checks. */
  findByQueueAndDateRange(queue: string, from: Date, to: Date): Promise<AuditJobRun[]>;
}

export const AUDIT_JOB_RUN_REPOSITORY = 'AUDIT_JOB_RUN_REPOSITORY';
