import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Asset transfers between sites, per tenant (#18). Additive only. Columns follow
 * `AssetTransferLogEntity` in `asset.entity.ts` and `base.entity.ts` exactly, so
 * the schema drift test finds no difference for this table. The asset and site
 * references stay `varchar`, as the entity declares them.
 *
 * The primary key and the tenant index keep TypeORM's generated names: renaming
 * them makes the drift test fail. Idempotent (guarded enum, IF NOT EXISTS), as the
 * migration rules in epic #8 require, so a re-run after a partial failure is safe.
 */
export class AddAssetTransferLogTable1782000140000 implements MigrationInterface {
  name = 'AddAssetTransferLogTable1782000140000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'asset_transfer_log_status_enum') THEN
          CREATE TYPE "asset_transfer_log_status_enum" AS ENUM ('initiated', 'in_transit', 'received', 'cancelled');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "asset_transfer_log" (
        "id"              uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"       uuid NOT NULL,
        "version"         integer NOT NULL,
        "created_at"      timestamp NOT NULL DEFAULT now(),
        "updated_at"      timestamp NOT NULL DEFAULT now(),
        "deleted_at"      timestamp,
        "is_deleted"      boolean NOT NULL DEFAULT false,
        "created_by"      varchar,
        "updated_by"      varchar,
        "asset_id"        varchar NOT NULL,
        "from_site_id"    varchar NOT NULL,
        "to_site_id"      varchar NOT NULL,
        "transferred_by"  varchar NOT NULL,
        "transferred_at"  timestamptz NOT NULL,
        "reason"          varchar NOT NULL,
        "status"          "asset_transfer_log_status_enum" NOT NULL,
        "received_by"     varchar,
        "received_at"     timestamptz,
        "notes"           text,
        CONSTRAINT "PK_a4e5ae6ca9bcf90aeaebcf82e14" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_c62a333992ed747944d0372626" ON "asset_transfer_log" ("tenant_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_c62a333992ed747944d0372626"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_transfer_log"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "asset_transfer_log_status_enum"`);
  }
}
