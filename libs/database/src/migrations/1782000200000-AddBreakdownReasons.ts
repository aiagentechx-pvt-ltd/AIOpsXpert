import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Breakdown reasons per tenant, and the reason picked on a work order (#80).
 * Additive only. Columns follow `breakdown-reason.entity.ts` and `base.entity.ts`
 * exactly, so the schema drift test finds no difference for this table.
 *
 * The primary key and the tenant index keep TypeORM's generated names: renaming
 * them makes the drift test fail. The unique index on (tenant_id, lower(name))
 * makes names unique per tenant ignoring case; the entity declares it by name
 * only, because @Index cannot express lower(). Idempotent (IF NOT EXISTS), as
 * the migration rules in epic #8 require, so a re-run after a partial failure
 * is safe.
 */
export class AddBreakdownReasons1782000200000 implements MigrationInterface {
  name = 'AddBreakdownReasons1782000200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "breakdown_reason" (
        "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"   uuid NOT NULL,
        "version"     integer NOT NULL,
        "created_at"  timestamp NOT NULL DEFAULT now(),
        "updated_at"  timestamp NOT NULL DEFAULT now(),
        "deleted_at"  timestamp,
        "is_deleted"  boolean NOT NULL DEFAULT false,
        "created_by"  varchar,
        "updated_by"  varchar,
        "name"        varchar(100) NOT NULL,
        "is_active"   boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_2b54f16d49f41461183ba433af7" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_3926f0366edae3f0df571b0cb6" ON "breakdown_reason" ("tenant_id");

      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_breakdown_reason_tenant_name"
        ON "breakdown_reason" ("tenant_id", lower("name"));

      ALTER TABLE "work_order" ADD COLUMN IF NOT EXISTS "breakdown_reason_id" uuid;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "work_order" DROP COLUMN IF EXISTS "breakdown_reason_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_breakdown_reason_tenant_name"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_3926f0366edae3f0df571b0cb6"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "breakdown_reason"`);
  }
}
