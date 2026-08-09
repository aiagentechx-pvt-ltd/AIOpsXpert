import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The baseline schema made `invoice_number` unique across the whole table, so two
 * tenants could never both issue an "INV-001" — a cross-tenant collision in a
 * multi-tenant product. Re-scope the constraint to (tenant_id, invoice_number),
 * matching the partial-on-is_deleted pattern used by the other tenant-scoped
 * unique indexes in this series, so a soft-deleted invoice frees its number.
 */
export class ScopeInvoiceNumberUniquenessToTenant1782000070000 implements MigrationInterface {
  name = 'ScopeInvoiceNumberUniquenessToTenant1782000070000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_c7ec75a1a4068196ea74b920df";

      CREATE UNIQUE INDEX IF NOT EXISTS "uq_invoice_tenant_number"
        ON "invoice" ("tenant_id", "invoice_number")
        WHERE "is_deleted" = false;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "uq_invoice_tenant_number";

      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_c7ec75a1a4068196ea74b920df"
        ON "invoice" USING btree ("invoice_number");
    `);
  }
}
