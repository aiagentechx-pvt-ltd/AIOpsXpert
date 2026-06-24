import { Between, Repository } from 'typeorm';
import { AuditJobRun, AuditJobRunRepository } from '@aiopsxpert/domain';
import { AuditJobRunEntity } from '../entities/audit-job-run.entity';

/**
 * TypeORM implementation of `AuditJobRunRepository`.
 *
 * Per AGENTS.md, this is the ONLY place that may touch `Repository<T>`,
 * `createQueryBuilder`, `orIgnore`, etc. Application services and processors
 * depend on the domain interface above, never on this class directly.
 *
 * Idempotency: insert uses `ON CONFLICT (queue, job_id) DO NOTHING` (via
 * `.orIgnore()`) which matches the `uq_audit_job_runs_job_id` constraint in
 * the migration. Re-running the mirror over the same Redis window is safe.
 */
export class TypeOrmAuditJobRunRepository implements AuditJobRunRepository {
  constructor(private readonly repo: Repository<AuditJobRunEntity>) {}

  async saveMany(rows: AuditJobRun[]): Promise<{ inserted: number }> {
    if (rows.length === 0) return { inserted: 0 };
    const entities = rows.map((r) => this.toEntity(r));
    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .into(AuditJobRunEntity)
      .values(entities as any)
      .orIgnore()
      .execute();
    // Postgres returns raw rows on RETURNING; on ON CONFLICT DO NOTHING the
    // affected count is the number of new rows. Fallback to rows.length when
    // the driver doesn't expose it.
    const inserted = (result.raw as unknown as { length: number } | null)?.length ?? rows.length;
    return { inserted };
  }

  async findByQueueAndDateRange(queue: string, from: Date, to: Date): Promise<AuditJobRun[]> {
    const entities = await this.repo.find({
      where: { queue, startedAt: Between(from, to) },
      order: { startedAt: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  private toDomain(e: AuditJobRunEntity): AuditJobRun {
    return {
      id: e.id,
      tenantId: e.tenantId ?? null,
      jobId: e.jobId,
      queue: e.queue,
      jobName: e.jobName,
      status: e.status,
      startedAt: e.startedAt,
      finishedAt: e.finishedAt,
      durationMs: e.durationMs,
      attempts: e.attempts,
      lastError: e.lastError,
      runData: e.runData,
    };
  }

  private toEntity(r: AuditJobRun): AuditJobRunEntity {
    const e = new AuditJobRunEntity();
    e.tenantId = (r.tenantId ?? null) as unknown as string;
    e.jobId = r.jobId;
    e.queue = r.queue;
    e.jobName = r.jobName;
    e.status = r.status;
    e.startedAt = r.startedAt;
    e.finishedAt = r.finishedAt;
    e.durationMs = r.durationMs;
    e.attempts = r.attempts;
    e.lastError = r.lastError;
    e.runData = r.runData;
    return e;
  }
}
