import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Spare-part indents raised against work orders, per tenant (#15). Additive only.
 * Columns follow `parts-indent.entity.ts` and `base.entity.ts` exactly, so the
 * schema drift test finds no difference for this table.
 *
 * The primary key and the three indexes keep TypeORM's generated names: renaming
 * them makes the drift test fail. Idempotent (IF NOT EXISTS), as the migration
 * rules in epic #8 require, so a re-run after a partial failure is safe.
 */
export class AddPartsIndentsTable1782000110000 implements MigrationInterface {
  name = 'AddPartsIndentsTable1782000110000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "parts_indents" (
        "id"               uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"        uuid NOT NULL,
        "version"          integer NOT NULL,
        "created_at"       timestamp NOT NULL DEFAULT now(),
        "updated_at"       timestamp NOT NULL DEFAULT now(),
        "deleted_at"       timestamp,
        "is_deleted"       boolean NOT NULL DEFAULT false,
        "created_by"       varchar,
        "updated_by"       varchar,
        "work_order_id"    uuid NOT NULL,
        "task_id"          uuid,
        "requested_by"     varchar NOT NULL,
        "requested_at"     timestamptz NOT NULL,
        "items"            jsonb NOT NULL DEFAULT '[]',
        "status"           varchar NOT NULL DEFAULT 'pending',
        "approved_by"      varchar,
        "approved_at"      timestamptz,
        "issued_by"        varchar,
        "issued_at"        timestamptz,
        "rejected_reason"  text,
        "notes"            text,
        CONSTRAINT "PK_09b38dd6adec5732956939b4ba0" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_06e591af6f865d78ffca089162" ON "parts_indents" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_35954e23ecdf4542488895b5bc" ON "parts_indents" ("work_order_id");
      CREATE INDEX IF NOT EXISTS "IDX_b27d78bcdeb6c787c9f67fccbf" ON "parts_indents" ("status");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_b27d78bcdeb6c787c9f67fccbf"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_35954e23ecdf4542488895b5bc"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_06e591af6f865d78ffca089162"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "parts_indents"`);
  }
}
