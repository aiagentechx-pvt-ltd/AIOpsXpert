import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Production runs per tenant, the input to OEE capture and the nightly OEE job (#17).
 * Additive only. Columns follow `production-run.entity.ts` and `base.entity.ts`
 * exactly, so the schema drift test finds no difference for this table. The run
 * times stay `timestamp`: the migration must match the entity, and moving them to
 * `timestamptz` is an entity change for its own issue.
 *
 * The primary key and the three indexes keep TypeORM's generated names: renaming
 * them makes the drift test fail. Idempotent (IF NOT EXISTS), as the migration
 * rules in epic #8 require, so a re-run after a partial failure is safe.
 */
export class AddProductionRunsTable1782000130000 implements MigrationInterface {
  name = 'AddProductionRunsTable1782000130000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "production_runs" (
        "id"                               uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                        uuid NOT NULL,
        "version"                          integer NOT NULL,
        "created_at"                       timestamp NOT NULL DEFAULT now(),
        "updated_at"                       timestamp NOT NULL DEFAULT now(),
        "deleted_at"                       timestamp,
        "is_deleted"                       boolean NOT NULL DEFAULT false,
        "created_by"                       varchar,
        "updated_by"                       varchar,
        "asset_id"                         uuid NOT NULL,
        "site_id"                          uuid NOT NULL,
        "start_time"                       timestamp NOT NULL,
        "end_time"                         timestamp,
        "shift_id"                         varchar,
        "operator_id"                      varchar,
        "planned_production_time_minutes"  integer NOT NULL,
        "ideal_cycle_time_seconds"         numeric NOT NULL,
        "total_pieces_produced"            integer NOT NULL DEFAULT 0,
        "good_pieces_produced"             integer NOT NULL DEFAULT 0,
        "scrap_pieces_produced"            integer NOT NULL DEFAULT 0,
        "status"                           varchar(20) NOT NULL DEFAULT 'running',
        "remarks"                          text,
        CONSTRAINT "PK_319cb70530e25a50797c9dbd001" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "IDX_5e1fdc5ccfd270817b6de94430" ON "production_runs" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_bfa8fa91c9374478b76cccdbc3" ON "production_runs" ("site_id");
      CREATE INDEX IF NOT EXISTS "IDX_fb506bac9ae8096d6c3c9cce2c" ON "production_runs" ("asset_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_fb506bac9ae8096d6c3c9cce2c"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bfa8fa91c9374478b76cccdbc3"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_5e1fdc5ccfd270817b6de94430"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "production_runs"`);
  }
}
