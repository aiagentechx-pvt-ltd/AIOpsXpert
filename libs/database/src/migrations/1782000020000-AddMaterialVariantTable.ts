import { MigrationInterface, QueryRunner } from 'typeorm';

/** ADR-0038 migration step 3 — reuses `material_status_enum` created by migration 1782000010000. */
export class AddMaterialVariantTable1782000020000 implements MigrationInterface {
  name = 'AddMaterialVariantTable1782000020000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "material_variant" (
        "id"             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"      uuid NOT NULL,
        "version"        integer NOT NULL DEFAULT 1,
        "created_at"     timestamptz NOT NULL DEFAULT now(),
        "updated_at"     timestamptz NOT NULL DEFAULT now(),
        "deleted_at"     timestamptz,
        "is_deleted"     boolean NOT NULL DEFAULT false,
        "created_by"     varchar,
        "updated_by"     varchar,
        "material_id"    uuid NOT NULL REFERENCES "material_master"("id"),
        "variant_code"   varchar NOT NULL,
        "color"          varchar,
        "size"           varchar,
        "qr_code"        varchar,
        "barcode_value"  varchar,
        "reorder_point"  numeric,
        "status"         "material_status_enum" NOT NULL DEFAULT 'active',
        "attributes"     jsonb
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_material_variant_tenant_code" ON "material_variant" ("tenant_id", "variant_code") WHERE "is_deleted" = false;
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_material_variant_tenant_barcode" ON "material_variant" ("tenant_id", "barcode_value") WHERE "barcode_value" IS NOT NULL;
      CREATE INDEX IF NOT EXISTS "idx_material_variant_tenant" ON "material_variant" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "idx_material_variant_tenant_material" ON "material_variant" ("tenant_id", "material_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "material_variant"`);
  }
}
