import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The payouts to vendors (#284). Additive only. Columns follow `vendor-payout.entity.ts` and
 * `base.entity.ts` exactly, so the schema drift test finds no difference.
 *
 * The primary key and the tenant index keep TypeORM's generated names: renaming them makes the
 * drift test fail. The foreign keys and the other indexes are named in the entity.
 * `uq_vendor_payout_open` is what stops a second open payout for one invoice.
 * Idempotent (guarded enum, IF NOT EXISTS), so a re-run after a partial failure is safe.
 */
export class AddVendorPayouts1782000260000 implements MigrationInterface {
  name = 'AddVendorPayouts1782000260000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vendor_payout_status_enum') THEN
          CREATE TYPE "vendor_payout_status_enum"
            AS ENUM ('requested', 'processing', 'processed', 'failed', 'rejected', 'reversed');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "vendor_payout" (
        "id"                      uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"               uuid NOT NULL,
        "version"                 integer NOT NULL DEFAULT 1,
        "created_at"              timestamptz NOT NULL DEFAULT now(),
        "updated_at"              timestamptz NOT NULL DEFAULT now(),
        "deleted_at"              timestamptz,
        "is_deleted"              boolean NOT NULL DEFAULT false,
        "created_by"              varchar,
        "updated_by"              varchar,
        "invoice_id"              uuid NOT NULL,
        "vendor_id"               uuid NOT NULL,
        "vendor_bank_account_id"  uuid NOT NULL,
        "payout_account_id"       uuid NOT NULL,
        "amount_paise"            bigint NOT NULL,
        "currency"                varchar NOT NULL,
        "status"                  "vendor_payout_status_enum" NOT NULL,
        "provider_payout_id"      varchar,
        "failure_reason"          varchar,
        "released_by"             varchar NOT NULL,
        "released_at"             timestamptz NOT NULL,
        "processed_at"            timestamptz,
        CONSTRAINT "PK_bf32b44e1ba6defea6b43775047" PRIMARY KEY ("id"),
        CONSTRAINT "FK_vendor_payout_invoice" FOREIGN KEY ("invoice_id") REFERENCES "invoice" ("id"),
        CONSTRAINT "FK_vendor_payout_vendor_bank_account"
          FOREIGN KEY ("vendor_bank_account_id") REFERENCES "vendor_bank_account" ("id"),
        CONSTRAINT "FK_vendor_payout_payout_account"
          FOREIGN KEY ("payout_account_id") REFERENCES "tenant_payout_account" ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_e1fa38261b25199e73a29adfbc" ON "vendor_payout" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "idx_vendor_payout_tenant_invoice" ON "vendor_payout" ("tenant_id", "invoice_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_vendor_payout_open"
        ON "vendor_payout" ("tenant_id", "invoice_id") WHERE "status" IN ('requested', 'processing');
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_vendor_payout_provider_payout"
        ON "vendor_payout" ("payout_account_id", "provider_payout_id");
    `);
  }

  /** Loses every stored payout. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "vendor_payout"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "vendor_payout_status_enum"`);
  }
}
