import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Audit-trail table for sync conflict decisions. Append-only; rows are not
 * meant to be deleted. The `decision` column is constrained at app level
 * (server/local/force) — keeping the DB type as varchar avoids a future
 * enum-add migration.
 */
export class AddConflictResolutionLog1717300000000 implements MigrationInterface {
  name = 'AddConflictResolutionLog1717300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "conflict_resolution_log" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "entity_type" varchar(64) NOT NULL,
        "entity_id" varchar NOT NULL,
        "decision" varchar(16) NOT NULL,
        "reason" text NULL,
        "decided_by" varchar NOT NULL,
        "decided_at" timestamptz NOT NULL,
        "server_state" jsonb NOT NULL,
        "local_state" jsonb NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_conflict_log_entity" ON "conflict_resolution_log" ("tenant_id", "entity_type", "entity_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_conflict_log_entity"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conflict_resolution_log"`);
  }
}
