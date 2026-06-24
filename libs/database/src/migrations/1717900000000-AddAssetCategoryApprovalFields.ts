import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAssetCategoryApprovalFields1717900000000 implements MigrationInterface {
  name = 'AddAssetCategoryApprovalFields1717900000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "asset_category"
        ADD COLUMN IF NOT EXISTS "approval_status"       VARCHAR(20)   NOT NULL DEFAULT 'active',
        ADD COLUMN IF NOT EXISTS "regulatory_approvals"  JSONB         NOT NULL DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS "approved_by"           VARCHAR(255),
        ADD COLUMN IF NOT EXISTS "approved_at"           TIMESTAMPTZ
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_category_approval_status"
        ON "asset_category" ("tenant_id", "approval_status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_asset_category_approval_status"`);
    await queryRunner.query(`
      ALTER TABLE "asset_category"
        DROP COLUMN IF EXISTS "approval_status",
        DROP COLUMN IF EXISTS "regulatory_approvals",
        DROP COLUMN IF EXISTS "approved_by",
        DROP COLUMN IF EXISTS "approved_at"
    `);
  }
}
