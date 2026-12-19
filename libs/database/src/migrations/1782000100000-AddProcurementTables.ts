import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Vendors and service contracts per tenant (#14). Additive only. Columns follow
 * `contract.entity.ts` and `base.entity.ts` exactly, so the schema drift test
 * finds no difference for these tables.
 *
 * `service_contract` includes the four credit-policy columns: migration
 * 1780000000000 skipped them because the table did not exist yet.
 *
 * A vendor code is unique per tenant among rows that are not soft-deleted, the
 * same partial-index pattern as migration 1782000070000. The primary keys and the
 * tenant indexes keep TypeORM's generated names: renaming them makes the drift
 * test fail. Idempotent (guarded enums, IF NOT EXISTS), as the migration rules in
 * epic #8 require, so a re-run after a partial failure is safe.
 *
 * `contract_credit_event` refers to contracts by id without a foreign key, so
 * neither direction of this migration touches it.
 */
export class AddProcurementTables1782000100000 implements MigrationInterface {
  name = 'AddProcurementTables1782000100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'service_contract_contract_type_enum') THEN
          CREATE TYPE "service_contract_contract_type_enum" AS ENUM ('warranty', 'amc', 'extended_warranty', 'insurance', 'rental_service');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'service_contract_coverage_type_enum') THEN
          CREATE TYPE "service_contract_coverage_type_enum" AS ENUM ('full', 'parts_only', 'labor_only', 'parts_and_labor');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "vendor" (
        "id"               uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"        uuid NOT NULL,
        "version"          integer NOT NULL,
        "created_at"       timestamp NOT NULL DEFAULT now(),
        "updated_at"       timestamp NOT NULL DEFAULT now(),
        "deleted_at"       timestamp,
        "is_deleted"       boolean NOT NULL DEFAULT false,
        "created_by"       varchar,
        "updated_by"       varchar,
        "name"             varchar NOT NULL,
        "vendor_code"      varchar NOT NULL,
        "contact_name"     varchar,
        "contact_phone"    varchar,
        "contact_email"    varchar,
        "address"          text,
        "specializations"  jsonb,
        "is_internal"      boolean NOT NULL DEFAULT false,
        "rating"           numeric(3,2),
        "is_active"        boolean NOT NULL DEFAULT true,
        "gst_number"       varchar,
        "state_code"       varchar(8),
        CONSTRAINT "PK_931a23f6231a57604f5a0e32780" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_38ae55dbdf4672100a944e1e39" ON "vendor" ("tenant_id");

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_vendor_tenant_code"
        ON "vendor" ("tenant_id", "vendor_code")
        WHERE "is_deleted" = false;

      CREATE TABLE IF NOT EXISTS "service_contract" (
        "id"                      uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"               uuid NOT NULL,
        "version"                 integer NOT NULL,
        "created_at"              timestamp NOT NULL DEFAULT now(),
        "updated_at"              timestamp NOT NULL DEFAULT now(),
        "deleted_at"              timestamp,
        "is_deleted"              boolean NOT NULL DEFAULT false,
        "created_by"              varchar,
        "updated_by"              varchar,
        "asset_id"                varchar,
        "asset_category_id"       varchar,
        "contract_type"           "service_contract_contract_type_enum" NOT NULL,
        "vendor_id"               varchar NOT NULL,
        "contract_number"         varchar NOT NULL,
        "start_date"              date NOT NULL,
        "end_date"                date NOT NULL,
        "coverage_type"           "service_contract_coverage_type_enum" NOT NULL,
        "response_sla_minutes"    integer,
        "resolution_sla_minutes"  integer,
        "currency_code"           varchar(3),
        "cost_per_period"         numeric(12,2),
        "cost_period"             varchar,
        "auto_renew"              boolean NOT NULL DEFAULT false,
        "renewal_reminder_days"   integer,
        "terms_document_url"      varchar,
        "is_active"               boolean NOT NULL DEFAULT true,
        "credit_model"            varchar(32) NOT NULL DEFAULT 'none',
        "credit_unit_amount"      numeric(14,2),
        "credit_cap_per_month"    numeric(14,2),
        "grace_period_minutes"    integer,
        CONSTRAINT "PK_ff58318f8230b8053067edd0343" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_3928e5dc9173eadc86a093cac6" ON "service_contract" ("tenant_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_3928e5dc9173eadc86a093cac6"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "service_contract"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_vendor_tenant_code"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_38ae55dbdf4672100a944e1e39"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "vendor"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "service_contract_coverage_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "service_contract_contract_type_enum"`);
  }
}
