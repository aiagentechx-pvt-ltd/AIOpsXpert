import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 4 industrial hardening — single migration covering three independent changes:
 *
 *   1. `audit_log.prev_hash` and `audit_log.hash` — tamper-evident hash chain
 *      per (tenant_id, entity_type, entity_id) scope. Index added for fast
 *      "find the latest log in the chain" lookup.
 *
 *   2. `asset.import_batch_id` and `work_orders.import_batch_id` — stamp rows
 *      written by a migration import so rollback can find them.
 *
 *   3. `migration_snapshot` — pre-state capture for the 30-day rollback window.
 *      `pre_state` is NULL when the row was created by the import (rollback =
 *      soft-delete) and populated when the row was updated (rollback = restore).
 *
 * All operations use IF [NOT] EXISTS so re-running is safe.
 */
export class AddIndustrialHardeningTables1716900000000 implements MigrationInterface {
  name = 'AddIndustrialHardeningTables1716900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Audit hash chain columns + lookup index
    await queryRunner.query(`ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "prev_hash" varchar(64) NULL`);
    await queryRunner.query(`ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "hash" varchar(64) NOT NULL DEFAULT ''`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_audit_log_chain_lookup" ON "audit_log" ("tenant_id", "entity_type", "entity_id", "timestamp")`,
    );

    // 2. import_batch_id stamps for rollback scope
    await queryRunner.query(`ALTER TABLE "asset" ADD COLUMN IF NOT EXISTS "import_batch_id" uuid NULL`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_asset_import_batch" ON "asset" ("tenant_id", "import_batch_id")`,
    );
    // "work_orders" (plural) is a legacy table: the current model defines
    // "work_order" (singular) and nothing creates the plural form. It survives
    // only on databases built by synchronize before the rename, so both
    // statements are guarded rather than assumed.
    if (await queryRunner.hasTable('work_orders')) {
      await queryRunner.query(`ALTER TABLE "work_orders" ADD COLUMN IF NOT EXISTS "import_batch_id" uuid NULL`);
      await queryRunner.query(
        `CREATE INDEX IF NOT EXISTS "idx_work_orders_import_batch" ON "work_orders" ("tenant_id", "import_batch_id")`,
      );
    }

    // 3. migration_snapshot table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "migration_snapshot" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "migration_job_id" uuid NOT NULL,
        "import_batch_id" uuid NOT NULL,
        "entity_type" varchar NOT NULL,
        "entity_id" varchar NOT NULL,
        "pre_state" jsonb NULL,
        "expires_at" timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_migration_snapshot_job" ON "migration_snapshot" ("migration_job_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_migration_snapshot_batch" ON "migration_snapshot" ("import_batch_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_migration_snapshot_expiry" ON "migration_snapshot" ("expires_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_snapshot_expiry"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_snapshot_batch"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_snapshot_job"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "migration_snapshot"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_work_orders_import_batch"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_import_batch"`);
    await queryRunner.query(`ALTER TABLE "work_orders" DROP COLUMN IF EXISTS "import_batch_id"`);
    await queryRunner.query(`ALTER TABLE "asset" DROP COLUMN IF EXISTS "import_batch_id"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_log_chain_lookup"`);
    await queryRunner.query(`ALTER TABLE "audit_log" DROP COLUMN IF EXISTS "hash"`);
    await queryRunner.query(`ALTER TABLE "audit_log" DROP COLUMN IF EXISTS "prev_hash"`);
  }
}
