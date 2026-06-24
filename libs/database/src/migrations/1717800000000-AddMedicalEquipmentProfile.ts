import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 3.3 — Medical Equipment Extension Profile
 *
 * Adds the `medical_equipment_profile` table following the existing
 * vehicle_profile / machine_profile extension-profile pattern.
 * No changes to the base `asset` table — this is purely additive.
 *
 * Key fields:
 *   - risk_class: CDSCO India / EU MDR / FDA device risk class (I, IIa, IIb, III)
 *   - aem_eligible: Alternative Equipment Maintenance flag (set by Clinical Engineer)
 *   - rfid_tag / nfc_tag: feed unified asset-scan service (Phase 2)
 *   - is_life_support: gates SLA tier and assignment rule priority
 */
export class AddMedicalEquipmentProfile1717800000000 implements MigrationInterface {
  name = 'AddMedicalEquipmentProfile1717800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medical_equipment_profile" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
        "deleted_at" timestamp with time zone,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "asset_id" uuid NOT NULL,
        "manufacturer" varchar NOT NULL,
        "modality" varchar NOT NULL,
        "risk_class" varchar(4) NOT NULL,
        "fda_udi_code" varchar,
        "cdsco_cert_no" varchar,
        "rfid_tag" varchar,
        "nfc_tag" varchar,
        "aem_eligible" boolean NOT NULL DEFAULT false,
        "aem_category" varchar(20),
        "is_life_support" boolean NOT NULL DEFAULT false,
        "hospital_department" varchar,
        "last_calibration_date" timestamp with time zone,
        "last_pm_date" timestamp with time zone,
        "warranty_expiry" timestamp with time zone,
        "software_version" varchar
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_medical_profile_tenant_asset"
      ON "medical_equipment_profile" ("tenant_id", "asset_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_medical_profile_rfid"
      ON "medical_equipment_profile" ("tenant_id", "rfid_tag")
      WHERE "rfid_tag" IS NOT NULL AND "is_deleted" = false
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_medical_profile_nfc"
      ON "medical_equipment_profile" ("tenant_id", "nfc_tag")
      WHERE "nfc_tag" IS NOT NULL AND "is_deleted" = false
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_medical_profile_tenant_asset"
      ON "medical_equipment_profile" ("tenant_id", "asset_id")
      WHERE "is_deleted" = false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_medical_profile_tenant_asset"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_medical_profile_nfc"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_medical_profile_rfid"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_medical_profile_tenant_asset"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medical_equipment_profile"`);
  }
}
