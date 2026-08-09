import { MigrationInterface, QueryRunner } from 'typeorm';

/** ADR-0038 migration step 2. */
export class AddMaterialMasterTable1782000010000 implements MigrationInterface {
  name = 'AddMaterialMasterTable1782000010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "material_type_enum" AS ENUM ('raw_material', 'wip', 'finished_good');
      CREATE TYPE "material_status_enum" AS ENUM ('active', 'inactive', 'discontinued');

      CREATE TABLE "material_master" (
        "id"                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"             uuid NOT NULL,
        "version"               integer NOT NULL DEFAULT 1,
        "created_at"            timestamptz NOT NULL DEFAULT now(),
        "updated_at"            timestamptz NOT NULL DEFAULT now(),
        "deleted_at"            timestamptz,
        "is_deleted"            boolean NOT NULL DEFAULT false,
        "created_by"            varchar,
        "updated_by"            varchar,
        "material_code"         varchar NOT NULL,
        "name"                  varchar NOT NULL,
        "material_type"         "material_type_enum" NOT NULL,
        "material_category_id"  uuid NOT NULL REFERENCES "material_category"("id"),
        "base_unit_of_measure"  varchar NOT NULL,
        "has_variants"          boolean NOT NULL DEFAULT false,
        "requires_batch"        boolean NOT NULL DEFAULT false,
        "status"                "material_status_enum" NOT NULL DEFAULT 'active',
        "reorder_point"         numeric,
        "default_vendor_id"     uuid,
        "qr_code"               varchar,
        "barcode_value"         varchar,
        "attributes"            jsonb
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_material_master_tenant_code" ON "material_master" ("tenant_id", "material_code") WHERE "is_deleted" = false;
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_material_master_tenant_barcode" ON "material_master" ("tenant_id", "barcode_value") WHERE "barcode_value" IS NOT NULL;
      CREATE INDEX IF NOT EXISTS "idx_material_master_tenant" ON "material_master" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "idx_material_master_tenant_category" ON "material_master" ("tenant_id", "material_category_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "material_master"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "material_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "material_type_enum"`);
  }
}
