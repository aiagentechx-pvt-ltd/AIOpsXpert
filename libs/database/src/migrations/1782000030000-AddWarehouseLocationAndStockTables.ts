import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-0038 migration step 4. Folds in, greenfield, with no separate ALTER:
 * - ADR-0047: `warehouse_location_id`, `quality_status`, `reserved_quantity` on `stock_lot`
 * - ADR-0042: SKU/unit-level identifier + capture-method columns
 * - ADR-0047: the `scrap` movement type
 */
export class AddWarehouseLocationAndStockTables1782000030000 implements MigrationInterface {
  name = 'AddWarehouseLocationAndStockTables1782000030000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "location_tag_type_enum" AS ENUM ('qr', 'barcode', 'rfid', 'nfc');

      CREATE TABLE "warehouse_location" (
        "id"                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"          uuid NOT NULL,
        "version"            integer NOT NULL DEFAULT 1,
        "created_at"         timestamptz NOT NULL DEFAULT now(),
        "updated_at"         timestamptz NOT NULL DEFAULT now(),
        "deleted_at"         timestamptz,
        "is_deleted"         boolean NOT NULL DEFAULT false,
        "created_by"         varchar,
        "updated_by"         varchar,
        "topology_node_id"   uuid NOT NULL,
        "code"               varchar NOT NULL,
        "name"               varchar NOT NULL,
        "capacity_units"     numeric,
        "location_tag_value" varchar,
        "location_tag_type"  "location_tag_type_enum",
        "is_active"          boolean NOT NULL DEFAULT true
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_warehouse_location_tenant_code" ON "warehouse_location" ("tenant_id", "code") WHERE "is_deleted" = false;
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_warehouse_location_tenant_tag" ON "warehouse_location" ("tenant_id", "location_tag_value") WHERE "location_tag_value" IS NOT NULL;
      CREATE INDEX IF NOT EXISTS "idx_warehouse_location_tenant_node" ON "warehouse_location" ("tenant_id", "topology_node_id");
    `);

    await queryRunner.query(`
      CREATE TYPE "warehouse_type_enum" AS ENUM ('rm', 'fg');
      CREATE TYPE "quality_status_enum" AS ENUM ('unrestricted', 'quarantine', 'blocked', 'rejected');
      CREATE TYPE "stock_lot_status_enum" AS ENUM ('open', 'closed');

      CREATE TABLE "stock_lot" (
        "id"                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"            uuid NOT NULL,
        "version"              integer NOT NULL DEFAULT 1,
        "created_at"           timestamptz NOT NULL DEFAULT now(),
        "updated_at"           timestamptz NOT NULL DEFAULT now(),
        "deleted_at"           timestamptz,
        "is_deleted"           boolean NOT NULL DEFAULT false,
        "created_by"           varchar,
        "updated_by"           varchar,
        "material_id"          uuid NOT NULL REFERENCES "material_master"("id"),
        "material_variant_id"  uuid REFERENCES "material_variant"("id"),
        "batch_id"             uuid REFERENCES "batches"("id"),
        "warehouse_type"       "warehouse_type_enum" NOT NULL,
        "warehouse_location_id" uuid REFERENCES "warehouse_location"("id"),
        "topology_node_id"     uuid,
        "asset_id"             uuid,
        "quantity_on_hand"     numeric NOT NULL DEFAULT 0,
        "reserved_quantity"    numeric NOT NULL DEFAULT 0,
        "quality_status"       "quality_status_enum" NOT NULL DEFAULT 'unrestricted',
        "status"               "stock_lot_status_enum" NOT NULL DEFAULT 'open',
        "rfid_tag_id"          varchar,
        "nfc_tag_id"           varchar,
        "serialized_code"      varchar
      );

      CREATE INDEX IF NOT EXISTS "idx_stock_lot_tenant_material" ON "stock_lot" ("tenant_id", "material_id", "material_variant_id");
      CREATE INDEX IF NOT EXISTS "idx_stock_lot_tenant_location" ON "stock_lot" ("tenant_id", "warehouse_location_id");
      CREATE INDEX IF NOT EXISTS "idx_stock_lot_tenant_quality" ON "stock_lot" ("tenant_id", "quality_status");
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_stock_lot_tenant_rfid" ON "stock_lot" ("tenant_id", "rfid_tag_id") WHERE "rfid_tag_id" IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_stock_lot_tenant_nfc" ON "stock_lot" ("tenant_id", "nfc_tag_id") WHERE "nfc_tag_id" IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_stock_lot_tenant_serialized" ON "stock_lot" ("tenant_id", "serialized_code") WHERE "serialized_code" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE TYPE "stock_movement_type_enum" AS ENUM (
        'receipt', 'putaway', 'pick', 'consume', 'produce', 'transfer', 'adjustment', 'dispatch', 'return', 'scrap'
      );
      CREATE TYPE "capture_method_enum" AS ENUM ('qr_scan', 'barcode_scan', 'rfid_scan', 'nfc_scan', 'manual');

      CREATE TABLE "stock_movement" (
        "id"                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id"           uuid NOT NULL,
        "version"             integer NOT NULL DEFAULT 1,
        "created_at"          timestamptz NOT NULL DEFAULT now(),
        "updated_at"          timestamptz NOT NULL DEFAULT now(),
        "deleted_at"          timestamptz,
        "is_deleted"          boolean NOT NULL DEFAULT false,
        "created_by"          varchar,
        "updated_by"          varchar,
        "movement_type"       "stock_movement_type_enum" NOT NULL,
        "material_id"         uuid NOT NULL REFERENCES "material_master"("id"),
        "material_variant_id" uuid REFERENCES "material_variant"("id"),
        "stock_lot_id"        uuid NOT NULL REFERENCES "stock_lot"("id"),
        "quantity"            numeric NOT NULL,
        "from_location_id"    uuid REFERENCES "warehouse_location"("id"),
        "to_location_id"      uuid REFERENCES "warehouse_location"("id"),
        "reference_type"      varchar,
        "reference_id"        uuid,
        "reason"              text,
        "capture_method"      "capture_method_enum",
        "captured_tag_value"  varchar,
        "occurred_at"         timestamptz NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "idx_stock_movement_tenant_lot" ON "stock_movement" ("tenant_id", "stock_lot_id");
      CREATE INDEX IF NOT EXISTS "idx_stock_movement_tenant_material_time" ON "stock_movement" ("tenant_id", "material_id", "occurred_at");
      CREATE INDEX IF NOT EXISTS "idx_stock_movement_tenant_reference" ON "stock_movement" ("tenant_id", "reference_type", "reference_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_movement"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "capture_method_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "stock_movement_type_enum"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_lot"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "stock_lot_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "quality_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "warehouse_type_enum"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "warehouse_location"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "location_tag_type_enum"`);
  }
}
