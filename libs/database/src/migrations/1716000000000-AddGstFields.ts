import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds GST-related columns to support Indian invoicing:
 *
 *   - vendor.state_code           — used by the GST engine to choose CGST+SGST vs IGST.
 *   - purchase_orders.cgst_amount — explicit breakdown so reports don't have to recompute.
 *   - purchase_orders.sgst_amount
 *   - purchase_orders.igst_amount
 *   - purchase_orders.hsn_sac     — single HSN/SAC code for the dominant line item
 *                                    (lower-fidelity than per-line but matches the
 *                                    monthly GSTR-2A summary format).
 *
 * Idempotent: uses IF NOT EXISTS so re-running is safe.
 */
export class AddGstFields1716000000000 implements MigrationInterface {
  name = 'AddGstFields1716000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "vendor" ADD COLUMN IF NOT EXISTS "state_code" varchar(8)`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "cgst_amount" numeric(12,2) NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "sgst_amount" numeric(12,2) NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "igst_amount" numeric(12,2) NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "hsn_sac" varchar(16)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "purchase_orders" DROP COLUMN IF EXISTS "hsn_sac"`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" DROP COLUMN IF EXISTS "igst_amount"`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" DROP COLUMN IF EXISTS "sgst_amount"`);
    await queryRunner.query(`ALTER TABLE "purchase_orders" DROP COLUMN IF EXISTS "cgst_amount"`);
    await queryRunner.query(`ALTER TABLE "vendor" DROP COLUMN IF EXISTS "state_code"`);
  }
}
