import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The accounts needed to pay a vendor from the app, and who approved an invoice (#283).
 * Additive only. Columns follow `tenant-payout-account.entity.ts`, `vendor-bank-account.entity.ts`,
 * `invoice.entity.ts` and `base.entity.ts` exactly, so the schema drift test finds no difference.
 *
 * The primary keys and the tenant indexes keep TypeORM's generated names: renaming them makes the
 * drift test fail. The foreign key and the unique indexes are named in the entities. Those indexes
 * are what stops a second active account.
 * Idempotent (guarded enum, IF NOT EXISTS), so a re-run after a partial failure is safe.
 */
export class AddPayoutAndVendorBankAccounts1782000250000 implements MigrationInterface {
  name = 'AddPayoutAndVendorBankAccounts1782000250000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_payout_account" (
        "id"                          uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                   uuid NOT NULL,
        "version"                     integer NOT NULL DEFAULT 1,
        "created_at"                  timestamptz NOT NULL DEFAULT now(),
        "updated_at"                  timestamptz NOT NULL DEFAULT now(),
        "deleted_at"                  timestamptz,
        "is_deleted"                  boolean NOT NULL DEFAULT false,
        "created_by"                  varchar,
        "updated_by"                  varchar,
        "key_id"                      varchar NOT NULL,
        "key_secret"                  bytea,
        "key_secret_wrapped_key"      bytea,
        "webhook_secret"              bytea NOT NULL,
        "webhook_secret_wrapped_key"  bytea NOT NULL,
        "account_number"              bytea NOT NULL,
        "account_number_wrapped_key"  bytea NOT NULL,
        "account_last_four"           varchar NOT NULL,
        "is_active"                   boolean NOT NULL,
        "tested_at"                   timestamptz,
        CONSTRAINT "PK_bf8701e84002e8aff2d53d44ec6" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_0bb16df887916b566df21caf6c" ON "tenant_payout_account" ("tenant_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_tenant_payout_account_active"
        ON "tenant_payout_account" ("tenant_id") WHERE "is_active" = true;

      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vendor_bank_account_status_enum') THEN
          CREATE TYPE "vendor_bank_account_status_enum" AS ENUM ('pending', 'active', 'rejected', 'replaced');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "vendor_bank_account" (
        "id"                          uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                   uuid NOT NULL,
        "version"                     integer NOT NULL DEFAULT 1,
        "created_at"                  timestamptz NOT NULL DEFAULT now(),
        "updated_at"                  timestamptz NOT NULL DEFAULT now(),
        "deleted_at"                  timestamptz,
        "is_deleted"                  boolean NOT NULL DEFAULT false,
        "created_by"                  varchar,
        "updated_by"                  varchar,
        "vendor_id"                   uuid NOT NULL,
        "holder_name"                 varchar NOT NULL,
        "ifsc"                        varchar NOT NULL,
        "account_number"              bytea NOT NULL,
        "account_number_wrapped_key"  bytea NOT NULL,
        "account_last_four"           varchar NOT NULL,
        "status"                      "vendor_bank_account_status_enum" NOT NULL,
        "entered_by"                  varchar NOT NULL,
        "decided_by"                  varchar,
        "decided_at"                  timestamptz,
        "provider_payout_account_id"  uuid,
        "provider_fund_account_id"    varchar,
        CONSTRAINT "PK_f2b92a4d905e2293c57bf6997d9" PRIMARY KEY ("id"),
        CONSTRAINT "FK_vendor_bank_account_vendor" FOREIGN KEY ("vendor_id") REFERENCES "vendor" ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_1176eba71e7214a5553f938e02" ON "vendor_bank_account" ("tenant_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_vendor_bank_account_active"
        ON "vendor_bank_account" ("tenant_id", "vendor_id") WHERE "status" = 'active';
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_vendor_bank_account_pending"
        ON "vendor_bank_account" ("tenant_id", "vendor_id") WHERE "status" = 'pending';
    `);

    // Last, because it locks a table that is in use. A nullable column without a default rewrites no row.
    await queryRunner.query(`ALTER TABLE "invoice" ADD COLUMN IF NOT EXISTS "approved_by" varchar`);
  }

  /** Loses the stored accounts, with their secrets, and who approved each invoice. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invoice" DROP COLUMN IF EXISTS "approved_by"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "vendor_bank_account"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "vendor_bank_account_status_enum"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_payout_account"`);
  }
}
