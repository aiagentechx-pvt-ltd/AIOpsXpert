import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAssetNotesTable1718300000000 implements MigrationInterface {
  name = 'AddAssetNotesTable1718300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_notes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "asset_id" varchar NOT NULL,
        "author_id" varchar NOT NULL,
        "author_designation" varchar,
        "note_type" varchar(30) NOT NULL,
        "body" text NOT NULL,
        "attachments" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "linked_work_order_id" varchar,
        "linked_spare_part_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "tags" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "visibility" varchar(10) NOT NULL DEFAULT 'org',
        "is_pinned" boolean NOT NULL DEFAULT false
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_notes_tenant_id"
        ON "asset_notes" ("tenant_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_notes_tenant_asset_created"
        ON "asset_notes" ("tenant_id", "asset_id", "created_at" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_notes_tenant_pinned"
        ON "asset_notes" ("tenant_id", "is_pinned")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_notes_tags_gin"
        ON "asset_notes" USING gin ("tags" jsonb_path_ops)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_notes_tags_gin"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_notes_tenant_pinned"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_notes_tenant_asset_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_notes_tenant_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_notes"`);
  }
}
