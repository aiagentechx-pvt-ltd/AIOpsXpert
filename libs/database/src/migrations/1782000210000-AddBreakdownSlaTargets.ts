import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Response and repair targets for breakdowns, one per tenant and priority (#89).
 * Additive only. Columns follow `breakdown-sla-target.entity.ts` and
 * `base.entity.ts` exactly, so the schema drift test finds no difference for
 * this table.
 *
 * The primary key and the tenant index keep TypeORM's generated names: renaming
 * them makes the drift test fail. The unique constraint is named in the entity.
 * Idempotent (guarded enum, IF NOT EXISTS), as the migration rules in epic #8
 * require, so a re-run after a partial failure is safe.
 */
export class AddBreakdownSlaTargets1782000210000 implements MigrationInterface {
  name = 'AddBreakdownSlaTargets1782000210000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'breakdown_sla_target_priority_enum') THEN
          CREATE TYPE "breakdown_sla_target_priority_enum" AS ENUM ('low', 'medium', 'high', 'critical');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "breakdown_sla_target" (
        "id"                uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"         uuid NOT NULL,
        "version"           integer NOT NULL,
        "created_at"        timestamp NOT NULL DEFAULT now(),
        "updated_at"        timestamp NOT NULL DEFAULT now(),
        "deleted_at"        timestamp,
        "is_deleted"        boolean NOT NULL DEFAULT false,
        "created_by"        varchar,
        "updated_by"        varchar,
        "priority"          "breakdown_sla_target_priority_enum" NOT NULL,
        "response_minutes"  integer NOT NULL,
        "repair_minutes"    integer NOT NULL,
        CONSTRAINT "PK_e0704c7145b78213c683c10e5cd" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_breakdown_sla_target_tenant_priority" UNIQUE ("tenant_id", "priority")
      );

      CREATE INDEX IF NOT EXISTS "IDX_c28929bcaebcec80aa8dd028ae" ON "breakdown_sla_target" ("tenant_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_c28929bcaebcec80aa8dd028ae"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "breakdown_sla_target"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "breakdown_sla_target_priority_enum"`);
  }
}
