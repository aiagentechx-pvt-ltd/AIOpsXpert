import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the standard concurrency and audit columns to the AI suggestion, AI
 * suggestion policy and asset health score tables (#21), typed as
 * `BaseTenantTimestamptzEntity` declares them. Those tables already store
 * `created_at` as `timestamptz` and have `is_deleted`, but were created without
 * `version`, `updated_at`, `deleted_at`, `created_by` and `updated_by`.
 *
 * Additive only. Existing rows get `version` 1 and `updated_at` now from the
 * column defaults; both defaults stay, because the base entity declares them.
 * Idempotent (`ADD COLUMN IF NOT EXISTS`), as the migration rules in epic #8
 * require, so a re-run after a partial failure is safe.
 */
export class AddStandardColumnsToAiAndHealthScoreTables1782000160000 implements MigrationInterface {
  name = 'AddStandardColumnsToAiAndHealthScoreTables1782000160000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "ai_suggestions"
        ADD COLUMN IF NOT EXISTS "version"    integer NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "created_by" varchar,
        ADD COLUMN IF NOT EXISTS "updated_by" varchar;

      ALTER TABLE "ai_suggestion_policies"
        ADD COLUMN IF NOT EXISTS "version"    integer NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "created_by" varchar,
        ADD COLUMN IF NOT EXISTS "updated_by" varchar;

      ALTER TABLE "asset_health_scores"
        ADD COLUMN IF NOT EXISTS "version"    integer NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "created_by" varchar,
        ADD COLUMN IF NOT EXISTS "updated_by" varchar;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "ai_suggestions"
        DROP COLUMN IF EXISTS "updated_by",
        DROP COLUMN IF EXISTS "created_by",
        DROP COLUMN IF EXISTS "deleted_at",
        DROP COLUMN IF EXISTS "updated_at",
        DROP COLUMN IF EXISTS "version";

      ALTER TABLE "ai_suggestion_policies"
        DROP COLUMN IF EXISTS "updated_by",
        DROP COLUMN IF EXISTS "created_by",
        DROP COLUMN IF EXISTS "deleted_at",
        DROP COLUMN IF EXISTS "updated_at",
        DROP COLUMN IF EXISTS "version";

      ALTER TABLE "asset_health_scores"
        DROP COLUMN IF EXISTS "updated_by",
        DROP COLUMN IF EXISTS "created_by",
        DROP COLUMN IF EXISTS "deleted_at",
        DROP COLUMN IF EXISTS "updated_at",
        DROP COLUMN IF EXISTS "version";
    `);
  }
}
