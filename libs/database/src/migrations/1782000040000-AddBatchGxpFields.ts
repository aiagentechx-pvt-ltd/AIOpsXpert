import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-0038 migration step 5 — additive GxP extension on the existing
 * `batches` table (Sprint 7 stub). All columns nullable; the Sprint 7 Line
 * Clearance pilot's existing usage is unaffected.
 */
export class AddBatchGxpFields1782000040000 implements MigrationInterface {
  name = 'AddBatchGxpFields1782000040000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "batch_kind_enum" AS ENUM ('api', 'drug_product');
      CREATE TYPE "dosage_form_enum" AS ENUM (
        'tablet', 'capsule', 'injection', 'syrup', 'cream', 'powder_for_reconstitution', 'ointment', 'other'
      );

      ALTER TABLE "batches"
        ADD COLUMN IF NOT EXISTS "batch_kind" "batch_kind_enum",
        ADD COLUMN IF NOT EXISTS "dosage_form" "dosage_form_enum",
        ADD COLUMN IF NOT EXISTS "strength" varchar,
        ADD COLUMN IF NOT EXISTS "potency_percent" numeric(5,2),
        ADD COLUMN IF NOT EXISTS "assay_percent" numeric(5,2),
        ADD COLUMN IF NOT EXISTS "manufacturing_date" date,
        ADD COLUMN IF NOT EXISTS "expiry_date" date,
        ADD COLUMN IF NOT EXISTS "retest_date" date,
        ADD COLUMN IF NOT EXISTS "coa_document_url" varchar;

      CREATE INDEX IF NOT EXISTS "idx_batch_expiry" ON "batches" ("expiry_date");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_batch_expiry"`);
    await queryRunner.query(`
      ALTER TABLE "batches"
        DROP COLUMN IF EXISTS "coa_document_url",
        DROP COLUMN IF EXISTS "retest_date",
        DROP COLUMN IF EXISTS "expiry_date",
        DROP COLUMN IF EXISTS "manufacturing_date",
        DROP COLUMN IF EXISTS "assay_percent",
        DROP COLUMN IF EXISTS "potency_percent",
        DROP COLUMN IF EXISTS "strength",
        DROP COLUMN IF EXISTS "dosage_form",
        DROP COLUMN IF EXISTS "batch_kind";
    `);
    await queryRunner.query(`DROP TYPE IF EXISTS "dosage_form_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "batch_kind_enum"`);
  }
}
