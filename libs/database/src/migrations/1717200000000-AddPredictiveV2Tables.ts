import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Predictive V2 — four new tables for shift-aware, state-clustered anomaly
 * detection. The v1 tables (asset_baselines, etc.) stay untouched so the
 * existing path keeps working until the feature flag flips.
 *
 * All tables follow `BaseTenantEntity` shape: id (uuid), tenant_id (uuid),
 * version, created_at, updated_at, deleted_at, is_deleted, created_by,
 * updated_by. Indexes target the hot lookup paths described in
 * [[project-anomaly-detection-design]].
 */
export class AddPredictiveV2Tables1717200000000 implements MigrationInterface {
  name = 'AddPredictiveV2Tables1717200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_operating_state_v2" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "asset_id" uuid NOT NULL,
        "state_label" varchar(32) NOT NULL,
        "centroid_vector" text NOT NULL,
        "sample_count" integer NOT NULL DEFAULT 0,
        "first_seen_at" timestamptz NOT NULL,
        "last_seen_at" timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_asset_op_state_v2_asset" ON "asset_operating_state_v2" ("tenant_id", "asset_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_baseline_v2" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "asset_id" uuid NOT NULL,
        "reading_type" varchar(64) NOT NULL,
        "shift_id" varchar(64) NULL,
        "day_type" varchar(32) NOT NULL,
        "operating_state_id" uuid NULL,
        "ewma_mean" double precision NOT NULL DEFAULT 0,
        "ewma_variance" double precision NOT NULL DEFAULT 0,
        "mad" double precision NOT NULL DEFAULT 0,
        "median" double precision NOT NULL DEFAULT 0,
        "p99" double precision NOT NULL DEFAULT 0,
        "p01" double precision NOT NULL DEFAULT 0,
        "decay_factor" double precision NOT NULL DEFAULT 0.05,
        "sample_count" integer NOT NULL DEFAULT 0
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_asset_baseline_v2_lookup" ON "asset_baseline_v2" ("tenant_id", "asset_id", "reading_type", "day_type")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "detector_config_v2" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "asset_id" uuid NOT NULL,
        "reading_type" varchar(64) NOT NULL,
        "detector_kind" varchar(32) NOT NULL,
        "threshold_value" double precision NOT NULL DEFAULT 3.5,
        "evaluated_at" timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_detector_config_v2_key" ON "detector_config_v2" ("tenant_id", "asset_id", "reading_type")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "drift_event" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "asset_id" uuid NOT NULL,
        "reading_type" varchar(64) NOT NULL,
        "baseline_id" uuid NOT NULL,
        "ks_statistic" double precision NOT NULL,
        "p_value" double precision NOT NULL,
        "detected_at" timestamptz NOT NULL,
        "retrain_queued" boolean NOT NULL DEFAULT false
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_drift_event_asset_time" ON "drift_event" ("tenant_id", "asset_id", "detected_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_drift_event_asset_time"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "drift_event"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_detector_config_v2_key"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "detector_config_v2"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_baseline_v2_lookup"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_baseline_v2"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_op_state_v2_asset"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_operating_state_v2"`);
  }
}
