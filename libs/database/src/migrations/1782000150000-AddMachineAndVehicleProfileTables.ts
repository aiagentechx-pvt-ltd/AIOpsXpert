import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Machine and vehicle extension profiles attached to assets, per tenant (#19).
 * Additive only. Columns follow `MachineProfileEntity` and `VehicleProfileEntity`
 * in `extension-profile.entity.ts` and `base.entity.ts` exactly, so the schema
 * drift test finds no difference for these tables. `asset_id` stays `varchar`, as
 * the entities declare it. The medical equipment profile table already exists and
 * is not touched.
 *
 * The primary keys and the indexes keep TypeORM's generated names: renaming them
 * makes the drift test fail. Idempotent (IF NOT EXISTS), as the migration rules in
 * epic #8 require, so a re-run after a partial failure is safe.
 */
export class AddMachineAndVehicleProfileTables1782000150000 implements MigrationInterface {
  name = 'AddMachineAndVehicleProfileTables1782000150000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "machine_profile" (
        "id"                           uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                    uuid NOT NULL,
        "version"                      integer NOT NULL,
        "created_at"                   timestamp NOT NULL DEFAULT now(),
        "updated_at"                   timestamp NOT NULL DEFAULT now(),
        "deleted_at"                   timestamp,
        "is_deleted"                   boolean NOT NULL DEFAULT false,
        "created_by"                   varchar,
        "updated_by"                   varchar,
        "asset_id"                     varchar NOT NULL,
        "machine_type"                 varchar NOT NULL,
        "power_rating_kw"              numeric(10,2),
        "voltage"                      numeric(10,2),
        "operating_pressure"           numeric(10,2),
        "max_rpm"                      integer,
        "operating_temperature_range"  varchar,
        "runtime_hours_total"          numeric(12,2),
        "last_service_runtime_hours"   numeric(12,2),
        "next_service_runtime_hours"   numeric(12,2),
        "safety_class"                 varchar,
        "requires_lockout_tagout"      boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_a5449e3cc2c8860547130f1c599" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_ef3683a9d318e5b1292c3b3377" ON "machine_profile" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_30e160c5539ad9c9f0559e0bab" ON "machine_profile" ("tenant_id", "asset_id");

      CREATE TABLE IF NOT EXISTS "vehicle_profile" (
        "id"                            uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                     uuid NOT NULL,
        "version"                       integer NOT NULL,
        "created_at"                    timestamp NOT NULL DEFAULT now(),
        "updated_at"                    timestamp NOT NULL DEFAULT now(),
        "deleted_at"                    timestamp,
        "is_deleted"                    boolean NOT NULL DEFAULT false,
        "created_by"                    varchar,
        "updated_by"                    varchar,
        "asset_id"                      varchar NOT NULL,
        "vehicle_type"                  varchar NOT NULL,
        "engine_type"                   varchar NOT NULL,
        "engine_capacity"               integer,
        "transmission"                  varchar NOT NULL,
        "seating_capacity"              integer,
        "gross_weight_kg"               integer,
        "registration_number"           varchar NOT NULL,
        "registration_expiry"           date,
        "insurance_provider"            varchar,
        "insurance_policy_number"       varchar,
        "insurance_expiry"              date,
        "fitness_certificate_expiry"    date,
        "pollution_certificate_expiry"  date,
        "current_odometer"              numeric(12,2),
        "odometer_unit"                 varchar NOT NULL,
        "last_service_odometer"         numeric(12,2),
        "next_service_odometer"         numeric(12,2),
        "assigned_driver_id"            varchar,
        "home_depot_site_id"            varchar,
        CONSTRAINT "PK_6160641757c09be006c0799abf8" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_0c8fdb7dff97dcf84ee564e9e2" ON "vehicle_profile" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_0c238c1f591e77ac574ec8f40c" ON "vehicle_profile" ("tenant_id", "asset_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_0c238c1f591e77ac574ec8f40c"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_0c8fdb7dff97dcf84ee564e9e2"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "vehicle_profile"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_30e160c5539ad9c9f0559e0bab"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ef3683a9d318e5b1292c3b3377"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "machine_profile"`);
  }
}
