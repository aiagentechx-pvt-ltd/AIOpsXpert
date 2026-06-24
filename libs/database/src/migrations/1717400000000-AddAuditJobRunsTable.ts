import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Durable mirror of BullMQ job runs for SOC 2 / ISO 27001 evidence.
 *
 * Redis is ephemeral and can evict; the audit-mirror service nightly copies
 * completed + failed jobs from each queue into this table. Audit retention
 * is enforced at the archive layer (out of scope for this migration).
 */
export class AddAuditJobRunsTable1717400000000 implements MigrationInterface {
  name = 'AddAuditJobRunsTable1717400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_job_runs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "job_id" varchar NOT NULL,
        "queue" varchar(64) NOT NULL,
        "job_name" varchar(128) NOT NULL,
        "status" varchar(16) NOT NULL,
        "started_at" timestamptz NOT NULL,
        "finished_at" timestamptz NOT NULL,
        "duration_ms" integer NOT NULL,
        "attempts" integer NOT NULL DEFAULT 1,
        "last_error" text NULL,
        "run_data" jsonb NULL,
        CONSTRAINT "uq_audit_job_runs_job_id" UNIQUE ("queue", "job_id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_audit_job_runs_queue_time" ON "audit_job_runs" ("queue", "started_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_audit_job_runs_status" ON "audit_job_runs" ("status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_job_runs_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_job_runs_queue_time"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_job_runs"`);
  }
}
