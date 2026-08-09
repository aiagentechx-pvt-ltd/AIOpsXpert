import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-0038 migration step 1 / ADR-0047 fold-in.
 * `default_receipt_status` is folded directly into this CREATE (greenfield —
 * no pointless ALTER-right-after-CREATE per ADR-0048's migration note).
 */
export class AddMaterialCategoryTable1782000000000 implements MigrationInterface {
  name = 'AddMaterialCategoryTable1782000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "stock_receipt_status_enum" AS ENUM ('unrestricted', 'quarantine');

      CREATE TABLE "material_category" (
        "id"                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"               uuid NOT NULL,
        "version"                 integer NOT NULL DEFAULT 1,
        "created_at"              timestamptz NOT NULL DEFAULT now(),
        "updated_at"              timestamptz NOT NULL DEFAULT now(),
        "deleted_at"              timestamptz,
        "is_deleted"              boolean NOT NULL DEFAULT false,
        "created_by"              varchar,
        "updated_by"              varchar,
        "name"                    varchar NOT NULL,
        "industry_type"           varchar NOT NULL,
        "default_unit_of_measure" varchar,
        "default_has_variants"    boolean NOT NULL DEFAULT false,
        "default_requires_batch"  boolean NOT NULL DEFAULT false,
        "default_receipt_status"  "stock_receipt_status_enum" NOT NULL DEFAULT 'unrestricted',
        "regulatory_approvals"    jsonb NOT NULL DEFAULT '[]',
        "is_active"               boolean NOT NULL DEFAULT true
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_material_category_tenant_name" ON "material_category" ("tenant_id", "name") WHERE "is_deleted" = false;
      CREATE INDEX IF NOT EXISTS "idx_material_category_tenant" ON "material_category" ("tenant_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "material_category"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "stock_receipt_status_enum"`);
  }
}
