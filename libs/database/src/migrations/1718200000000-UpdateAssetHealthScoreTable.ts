import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateAssetHealthScoreTable1718200000000 implements MigrationInterface {
  name = 'UpdateAssetHealthScoreTable1718200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Create the table if it doesn't exist (with the new schema)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_health_scores" (
        "id"              UUID          NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"       UUID          NOT NULL,
        "asset_id"        UUID          NOT NULL,
        "score"           INTEGER       NOT NULL,
        "risk_band"       VARCHAR(10)   NOT NULL DEFAULT 'green',
        "components"      JSONB         NOT NULL DEFAULT '[]',
        "computed_at"     TIMESTAMPTZ   NOT NULL,
        "valid_until"     TIMESTAMPTZ   NOT NULL,
        "model_version"   VARCHAR(20)   NOT NULL DEFAULT '1.0',
        "is_deleted"      BOOLEAN       NOT NULL DEFAULT false,
        "created_at"      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_asset_health_scores" PRIMARY KEY ("id")
      )
    `);

    // Add columns that may not exist if the table was created with the old schema
    await queryRunner.query(`
      ALTER TABLE "asset_health_scores"
        ADD COLUMN IF NOT EXISTS "score"         INTEGER       NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "risk_band"     VARCHAR(10)   NOT NULL DEFAULT 'green',
        ADD COLUMN IF NOT EXISTS "components"    JSONB         NOT NULL DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS "computed_at"   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS "valid_until"   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS "model_version" VARCHAR(20)   NOT NULL DEFAULT '1.0',
        ADD COLUMN IF NOT EXISTS "last_calculated_at" TIMESTAMPTZ
    `);

    // Backfill old `overall_score` → `score` and `last_calculated_at` → `computed_at` if they existed.
    //
    // This previously ended in `.catch(() => {})` on the assumption that a
    // missing column could simply be ignored. It cannot: migrations run inside
    // a transaction, and once Postgres rejects a statement the entire
    // transaction is aborted -- every subsequent command fails with "current
    // transaction is aborted" regardless of what JavaScript does with the
    // rejected promise. Swallowing the error hid the cause without preventing
    // the failure. The column must be checked BEFORE the statement runs.
    if (await queryRunner.hasColumn('asset_health_scores', 'overall_score')) {
      await queryRunner.query(`
        UPDATE "asset_health_scores"
          SET "score" = COALESCE("overall_score", 0),
              "computed_at" = COALESCE("last_calculated_at", NOW()),
              "valid_until" = COALESCE("last_calculated_at", NOW()) + INTERVAL '24 hours'
          WHERE "score" = 0 AND "overall_score" IS NOT NULL
      `);
    }

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_health_tenant_asset_computed"
        ON "asset_health_scores" ("tenant_id", "asset_id", "computed_at" DESC);
      CREATE INDEX IF NOT EXISTS "IDX_asset_health_risk_band"
        ON "asset_health_scores" ("tenant_id", "risk_band");
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_health_tenant_asset_computed"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_health_risk_band"`);
  }
}
