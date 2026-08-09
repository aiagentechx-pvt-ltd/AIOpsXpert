import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the `capabilities` jsonb column to `tenant_config` and backfills it
 * from the existing boolean toggles + industry defaults.
 *
 * After this migration, controllers use `@RequiresCapability(...)` to gate
 * features. The legacy boolean columns stay in place for back-compat reads
 * during the rollout window — new code should read `capabilities` directly.
 *
 * Backfill rule mirrors `capabilitiesFromLegacyFlags()` in libs/domain so the
 * SQL and TypeScript stay in sync:
 *   - core capabilities seeded for every tenant
 *   - oee/calibration/loto/gps_geofence/offline_mode added if their boolean
 *     is true (offline defaults to on per the legacy default)
 *   - India channel + regulatory capabilities added when country code is IN
 *   - Industry-specific defaults appended per `INDUSTRY_DEFAULT_CAPABILITIES`
 */
export class AddTenantCapabilities1717500000000 implements MigrationInterface {
  name = 'AddTenantCapabilities1717500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenant_config" ADD COLUMN IF NOT EXISTS "capabilities" jsonb NOT NULL DEFAULT '[]'::jsonb`
    );

    // Core capabilities every tenant gets
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = (
        SELECT to_jsonb(array(
          SELECT DISTINCT unnest(ARRAY[
            'work_order',
            'preventive_maintenance',
            'work_request_portal',
            'procedures',
            'reporting',
            'automation',
            'qr_scan'
          ])
        ))
      )
      WHERE "capabilities" IS NULL OR "capabilities" = '[]'::jsonb
    `);

    // Append offline_mode where enabled
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["offline_mode"]'::jsonb
      WHERE COALESCE("enable_offline_mode", true) = true
        AND NOT ("capabilities" ? 'offline_mode')
    `);

    // OEE
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["oee", "production_run"]'::jsonb
      WHERE "enable_oee" = true
        AND NOT ("capabilities" ? 'oee')
    `);

    // Calibration
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["calibration"]'::jsonb
      WHERE "enable_calibration" = true
        AND NOT ("capabilities" ? 'calibration')
    `);

    // LOTO
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["loto"]'::jsonb
      WHERE "enable_loto" = true
        AND NOT ("capabilities" ? 'loto')
    `);

    // GPS geofence
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["gps_geofence"]'::jsonb
      WHERE "enforce_gps_geofence" = true
        AND NOT ("capabilities" ? 'gps_geofence')
    `);

    // India channel + regulatory capabilities for tenants registered in India
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" =
        "capabilities" || '["whatsapp", "tally", "upi_razorpay", "gst_invoicing", "india_regulatory"]'::jsonb
      WHERE UPPER(TRIM(COALESCE("country", ''))) IN ('IN', 'IND', 'INDIA')
        AND NOT ("capabilities" ? 'india_regulatory')
    `);

    // Industry-specific additions matching INDUSTRY_DEFAULT_CAPABILITIES.
    //
    // These are keyed on tenant_config.industry_type, a column the current
    // entity model no longer defines -- it survives only on databases built
    // before it was dropped. Postgres validates column references at parse
    // time, so these statements fail on a fresh database even though the table
    // is empty and they would match zero rows. Skipping when the column is
    // absent preserves the behaviour on legacy databases while letting a new
    // environment migrate cleanly.
    if (await queryRunner.hasColumn('tenant_config', 'industry_type')) {
    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" =
        "capabilities" || '["oee", "calibration", "loto", "gmp", "production_run", "predictive", "iot"]'::jsonb
      WHERE "industry_type" = 'pharma'
        AND NOT ("capabilities" ? 'gmp')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" =
        "capabilities" || '["oee", "loto", "production_run", "predictive", "iot", "fleet"]'::jsonb
      WHERE "industry_type" = 'automotive'
        AND NOT ("capabilities" ? 'fleet')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" =
        "capabilities" || '["nabh", "medical_equipment", "aem", "calibration", "cold_chain", "nfc_scan", "rfid_scan", "barcode_scan", "field_service"]'::jsonb
      WHERE "industry_type" = 'hospital'
        AND NOT ("capabilities" ? 'medical_equipment')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["fleet", "field_service", "gps_geofence"]'::jsonb
      WHERE "industry_type" = 'logistics'
        AND NOT ("capabilities" ? 'fleet')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["field_service", "iot"]'::jsonb
      WHERE "industry_type" = 'facility_management'
        AND NOT ("capabilities" ? 'field_service')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["field_service"]'::jsonb
      WHERE "industry_type" = 'hotel'
        AND NOT ("capabilities" ? 'field_service')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["oee", "calibration", "production_run", "cold_chain"]'::jsonb
      WHERE "industry_type" = 'food_processing'
        AND NOT ("capabilities" ? 'cold_chain')
    `);

    await queryRunner.query(`
      UPDATE "tenant_config"
      SET "capabilities" = "capabilities" || '["oee", "production_run"]'::jsonb
      WHERE "industry_type" = 'textile'
        AND NOT ("capabilities" ? 'oee')
    `);
    } // end industry_type guard

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tenant_config_capabilities_gin" ON "tenant_config" USING gin ("capabilities" jsonb_path_ops)`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tenant_config_capabilities_gin"`);
    await queryRunner.query(`ALTER TABLE "tenant_config" DROP COLUMN IF EXISTS "capabilities"`);
  }
}
