import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the contract-credit ledger and extends `service_contract` with credit-policy fields.
 * Idempotent: uses IF NOT EXISTS / IF EXISTS everywhere. See
 * docs/architecture/contract-credit-engine.md for the full design.
 */
export class AddContractCreditEvent1780000000000 implements MigrationInterface {
  name = 'AddContractCreditEvent1780000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Extend service_contract with credit-policy columns.
    //    Guarded: no entity defines "service_contract" and no migration creates
    //    it, so it is present only on databases that predate the current model.
    //    On a fresh database this step is correctly skipped.
    if (await queryRunner.hasTable('service_contract')) {
      await queryRunner.query(`
        ALTER TABLE "service_contract"
          ADD COLUMN IF NOT EXISTS "credit_model" varchar(32) NOT NULL DEFAULT 'none',
          ADD COLUMN IF NOT EXISTS "credit_unit_amount" numeric(14, 2),
          ADD COLUMN IF NOT EXISTS "credit_cap_per_month" numeric(14, 2),
          ADD COLUMN IF NOT EXISTS "grace_period_minutes" integer
      `);
    }

    // 2. Create contract_credit_event ledger.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "contract_credit_event" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "contract_id" uuid NOT NULL,
        "asset_id" uuid NOT NULL,
        "work_order_id" uuid,
        "downtime_event_id" uuid,
        "trigger" varchar(32) NOT NULL,
        "breach_started_at" TIMESTAMPTZ NOT NULL,
        "breach_ended_at" TIMESTAMPTZ,
        "breach_minutes" integer NOT NULL,
        "credit_model" varchar(32) NOT NULL,
        "credit_amount" numeric(14, 2) NOT NULL,
        "currency_code" char(3) NOT NULL,
        "status" varchar(32) NOT NULL DEFAULT 'earned',
        "notes" text,
        "claimed_by" uuid,
        "claimed_at" TIMESTAMPTZ,
        "applied_invoice_ref" varchar,
        "computation_version" integer NOT NULL,
        "computed_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "recomputed_at" TIMESTAMPTZ
      )
    `);

    // 3. Indexes — tenant first (composite) for fast list views + cap aggregation.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contract_credit_event_tenant_id"
        ON "contract_credit_event" ("tenant_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contract_credit_event_tenant_status"
        ON "contract_credit_event" ("tenant_id", "status")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contract_credit_event_contract"
        ON "contract_credit_event" ("tenant_id", "contract_id", "breach_started_at" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contract_credit_event_asset"
        ON "contract_credit_event" ("tenant_id", "asset_id", "breach_started_at" DESC)
    `);

    // Idempotency key for the engine — one credit row per (tenant, contract, WO).
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_contract_credit_event_workorder_unique"
        ON "contract_credit_event" ("tenant_id", "contract_id", "work_order_id")
        WHERE "work_order_id" IS NOT NULL AND "is_deleted" = false
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contract_credit_event_workorder_unique"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contract_credit_event_asset"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contract_credit_event_contract"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contract_credit_event_tenant_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contract_credit_event_tenant_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "contract_credit_event"`);

    if (!(await queryRunner.hasTable('service_contract'))) return;
    await queryRunner.query(`
      ALTER TABLE "service_contract"
        DROP COLUMN IF EXISTS "grace_period_minutes",
        DROP COLUMN IF EXISTS "credit_cap_per_month",
        DROP COLUMN IF EXISTS "credit_unit_amount",
        DROP COLUMN IF EXISTS "credit_model"
    `);
  }
}
