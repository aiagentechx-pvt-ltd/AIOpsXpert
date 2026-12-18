import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Work-order type policies per tenant (#11). Additive only. Columns follow
 * `wo-type-policy.entity.ts` and `base.entity.ts` exactly, so the schema drift
 * test finds no difference for this table.
 *
 * The primary key and the tenant index keep TypeORM's generated names: renaming
 * them makes the drift test fail. The unique constraint is named in the entity.
 * Idempotent (guarded enum, IF NOT EXISTS), as the migration rules in epic #8
 * require, so a re-run after a partial failure is safe.
 */
export class AddWoTypePolicyTable1782000080000 implements MigrationInterface {
  name = 'AddWoTypePolicyTable1782000080000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'wo_type_policy_work_order_type_enum') THEN
          CREATE TYPE "wo_type_policy_work_order_type_enum" AS ENUM ('maintenance', 'breakdown', 'qco', 'predictive');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "wo_type_policy" (
        "id"                         uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                  uuid NOT NULL,
        "version"                    integer NOT NULL,
        "created_at"                 timestamp NOT NULL DEFAULT now(),
        "updated_at"                 timestamp NOT NULL DEFAULT now(),
        "deleted_at"                 timestamp,
        "is_deleted"                 boolean NOT NULL DEFAULT false,
        "created_by"                 varchar,
        "updated_by"                 varchar,
        "work_order_type"            "wo_type_policy_work_order_type_enum" NOT NULL,
        "allow_draft_status"         boolean NOT NULL DEFAULT false,
        "requires_approval"          boolean NOT NULL DEFAULT true,
        "allow_self_accept"          boolean NOT NULL DEFAULT false,
        "sla_urgency_multiplier"     double precision NOT NULL DEFAULT 1,
        "auto_escalate"              boolean NOT NULL DEFAULT false,
        "auto_close_downtime"        boolean NOT NULL DEFAULT false,
        "requires_completion_photo"  boolean NOT NULL DEFAULT false,
        "requires_breakdown_reason"  boolean NOT NULL DEFAULT false,
        "is_active"                  boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_88f0619c4c9ddb96549816a1f47" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_wo_type_policy_tenant_type" UNIQUE ("tenant_id", "work_order_type")
      );

      CREATE INDEX IF NOT EXISTS "IDX_186461ea1d349ec811dcacc8ee" ON "wo_type_policy" ("tenant_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_186461ea1d349ec811dcacc8ee"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wo_type_policy"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "wo_type_policy_work_order_type_enum"`);
  }
}
