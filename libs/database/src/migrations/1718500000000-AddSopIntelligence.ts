import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSopIntelligence1718500000000 implements MigrationInterface {
  name = 'AddSopIntelligence1718500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Extend procedures table with SOP intelligence columns
    await queryRunner.query(`
      ALTER TABLE "procedures"
        ADD COLUMN IF NOT EXISTS "deviation_count" integer NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "last_deviation_at" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "linked_capa_ids" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);

    // New procedure_deviations table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "procedure_deviations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "procedure_id" varchar NOT NULL,
        "procedure_step_id" varchar,
        "work_order_id" varchar,
        "reported_by" varchar NOT NULL,
        "reason" varchar(30) NOT NULL,
        "description" text NOT NULL,
        "correction_taken" text,
        "capa_id" varchar,
        "occurred_at" TIMESTAMPTZ NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_procedure_deviations_tenant_id"
        ON "procedure_deviations" ("tenant_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_procedure_deviations_procedure_occurred"
        ON "procedure_deviations" ("tenant_id", "procedure_id", "occurred_at" DESC)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_procedure_deviations_procedure_occurred"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_procedure_deviations_tenant_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "procedure_deviations"`);
    await queryRunner.query(`ALTER TABLE "procedures" DROP COLUMN IF EXISTS "linked_capa_ids"`);
    await queryRunner.query(`ALTER TABLE "procedures" DROP COLUMN IF EXISTS "last_deviation_at"`);
    await queryRunner.query(`ALTER TABLE "procedures" DROP COLUMN IF EXISTS "deviation_count"`);
  }
}
