import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-0042 gap-fix: `AssetEntity` only had columns for 2 of the 4 declared
 * identification capabilities (`qrCode`/`nfcTag` existed; `barcodeValue`/
 * `rfidTagId` did not), leaving `CAPABILITY.BARCODE_SCAN`/`CAPABILITY.RFID_SCAN`
 * declared but unusable on assets. Additive, nullable, no dependency on any
 * other table in this series.
 */
export class AddAssetIdentifierColumns1782000060000 implements MigrationInterface {
  name = 'AddAssetIdentifierColumns1782000060000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "asset"
        ADD COLUMN IF NOT EXISTS "barcode_value" varchar,
        ADD COLUMN IF NOT EXISTS "rfid_tag_id" varchar;

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_tenant_barcode" ON "asset" ("tenant_id", "barcode_value") WHERE "barcode_value" IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_tenant_rfid" ON "asset" ("tenant_id", "rfid_tag_id") WHERE "rfid_tag_id" IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_asset_tenant_rfid"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_asset_tenant_barcode"`);
    await queryRunner.query(`
      ALTER TABLE "asset"
        DROP COLUMN IF EXISTS "rfid_tag_id",
        DROP COLUMN IF EXISTS "barcode_value";
    `);
  }
}
