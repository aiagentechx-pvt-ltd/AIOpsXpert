import { MigrationInterface, QueryRunner } from 'typeorm';

/** ADR-0048 — alternate purchase/issue UoM conversion, additive, empty by default. */
export class AddMaterialUomTable1782000050000 implements MigrationInterface {
  name = 'AddMaterialUomTable1782000050000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "material_uom_type_enum" AS ENUM ('purchase', 'issue', 'stock');

      CREATE TABLE "material_uom" (
        "id"                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"                  uuid NOT NULL,
        "version"                    integer NOT NULL DEFAULT 1,
        "created_at"                 timestamptz NOT NULL DEFAULT now(),
        "updated_at"                 timestamptz NOT NULL DEFAULT now(),
        "deleted_at"                 timestamptz,
        "is_deleted"                 boolean NOT NULL DEFAULT false,
        "created_by"                 varchar,
        "updated_by"                 varchar,
        "material_id"                uuid NOT NULL REFERENCES "material_master"("id"),
        "uom_code"                   varchar NOT NULL,
        "conversion_factor_to_base"  numeric NOT NULL,
        "uom_type"                   "material_uom_type_enum" NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_material_uom_tenant_material_code" ON "material_uom" ("tenant_id", "material_id", "uom_code") WHERE "is_deleted" = false;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "material_uom"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "material_uom_type_enum"`);
  }
}
