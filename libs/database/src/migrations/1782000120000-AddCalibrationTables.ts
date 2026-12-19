import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Calibration schedules, records and certificates per tenant (#16). Additive only.
 * Columns follow the three calibration entity files and `base.entity.ts` exactly,
 * so the schema drift test finds no difference for these tables. The dates the
 * entities declare as `timestamp` stay `timestamp`: the migration must match the
 * entities, and moving them to `timestamptz` is an entity change for its own issue.
 *
 * The two unique constraints are named in the entities. The primary keys and the
 * indexes keep TypeORM's generated names: renaming them makes the drift test fail.
 * Idempotent (guarded enums, IF NOT EXISTS), as the migration rules in epic #8
 * require, so a re-run after a partial failure is safe.
 */
export class AddCalibrationTables1782000120000 implements MigrationInterface {
  name = 'AddCalibrationTables1782000120000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'calibration_schedule_interval_type_enum') THEN
          CREATE TYPE "calibration_schedule_interval_type_enum" AS ENUM ('days', 'usage_hours', 'cycle_count');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'calibration_record_result_enum') THEN
          CREATE TYPE "calibration_record_result_enum" AS ENUM ('pass', 'fail', 'adjusted');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "calibration_schedule" (
        "id"                      uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"               uuid NOT NULL,
        "version"                 integer NOT NULL,
        "created_at"              timestamp NOT NULL DEFAULT now(),
        "updated_at"              timestamp NOT NULL DEFAULT now(),
        "deleted_at"              timestamp,
        "is_deleted"              boolean NOT NULL DEFAULT false,
        "created_by"              varchar,
        "updated_by"              varchar,
        "asset_id"                uuid NOT NULL,
        "component_id"            uuid,
        "interval_type"           "calibration_schedule_interval_type_enum" NOT NULL DEFAULT 'days',
        "interval_value"          integer NOT NULL,
        "last_calibration_date"   timestamp,
        "next_due_date"           timestamp NOT NULL,
        "standard_reference"      varchar NOT NULL,
        "auto_create_work_order"  boolean NOT NULL DEFAULT true,
        "responsible_role"        varchar NOT NULL,
        "tolerance"               varchar,
        "is_active"               boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_9a7e66e4ddc36e63ecc42cc82c9" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_calibration_schedule_tenant_asset_standard" UNIQUE ("tenant_id", "asset_id", "standard_reference")
      );

      CREATE INDEX IF NOT EXISTS "IDX_ec250f54ac70d2308fe15d8eee" ON "calibration_schedule" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_24b7bb180722159bd22fbb6f48" ON "calibration_schedule" ("asset_id");

      CREATE TABLE IF NOT EXISTS "calibration_record" (
        "id"                        uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                 uuid NOT NULL,
        "version"                   integer NOT NULL,
        "created_at"                timestamp NOT NULL DEFAULT now(),
        "updated_at"                timestamp NOT NULL DEFAULT now(),
        "deleted_at"                timestamp,
        "is_deleted"                boolean NOT NULL DEFAULT false,
        "created_by"                varchar,
        "updated_by"                varchar,
        "asset_id"                  uuid NOT NULL,
        "schedule_id"               uuid,
        "work_order_id"             uuid,
        "calibrated_by"             varchar NOT NULL,
        "calibrated_at"             timestamp NOT NULL,
        "result"                    "calibration_record_result_enum" NOT NULL,
        "reference_standard"        varchar NOT NULL,
        "measured_value"            numeric(10,4),
        "expected_value"            numeric(10,4),
        "tolerance"                 numeric(10,4),
        "uncertainty"               numeric(10,4),
        "environmental_conditions"  jsonb,
        "notes"                     text,
        "certificate_id"            uuid,
        CONSTRAINT "PK_49d68aa6e8c73bf771e37f5c08b" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_06d62cfc68be786e3c7f4ca8dd" ON "calibration_record" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_ae76d5046796c58512967abca4" ON "calibration_record" ("asset_id");
      CREATE INDEX IF NOT EXISTS "IDX_f61c413b73354a52d0799b6a95" ON "calibration_record" ("schedule_id");
      CREATE INDEX IF NOT EXISTS "IDX_380fa39675578b69622c2ab775" ON "calibration_record" ("work_order_id");
      CREATE INDEX IF NOT EXISTS "IDX_c420389efb818477c7ba2580a4" ON "calibration_record" ("certificate_id");

      CREATE TABLE IF NOT EXISTS "calibration_certificate" (
        "id"                     uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"              uuid NOT NULL,
        "version"                integer NOT NULL,
        "created_at"             timestamp NOT NULL DEFAULT now(),
        "updated_at"             timestamp NOT NULL DEFAULT now(),
        "deleted_at"             timestamp,
        "is_deleted"             boolean NOT NULL DEFAULT false,
        "created_by"             varchar,
        "updated_by"             varchar,
        "calibration_record_id"  uuid NOT NULL,
        "certificate_number"     varchar NOT NULL,
        "issued_by"              varchar NOT NULL,
        "issued_at"              timestamp NOT NULL,
        "valid_until"            timestamp NOT NULL,
        "document_url"           varchar,
        CONSTRAINT "PK_89f4be39d30efc0b1314f43bcd2" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_calibration_certificate_tenant_number" UNIQUE ("tenant_id", "certificate_number")
      );

      CREATE INDEX IF NOT EXISTS "IDX_3c4d211d4dab501cfee27ee4d2" ON "calibration_certificate" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_bfc675f3cc7d461ebbc9b89d30" ON "calibration_certificate" ("calibration_record_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bfc675f3cc7d461ebbc9b89d30"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_3c4d211d4dab501cfee27ee4d2"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "calibration_certificate"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_c420389efb818477c7ba2580a4"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_380fa39675578b69622c2ab775"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_f61c413b73354a52d0799b6a95"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ae76d5046796c58512967abca4"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_06d62cfc68be786e3c7f4ca8dd"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "calibration_record"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_24b7bb180722159bd22fbb6f48"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ec250f54ac70d2308fe15d8eee"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "calibration_schedule"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "calibration_record_result_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "calibration_schedule_interval_type_enum"`);
  }
}
