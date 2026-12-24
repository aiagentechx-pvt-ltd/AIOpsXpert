import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Indexes for the columns that breakdown analytics (#101) filters and joins on (#100).
 * Additive only. The same indexes are declared on `work-order.entity.ts` and
 * `task.entity.ts`, so the schema drift test finds no difference.
 *
 * Writes to the four tables wait until the migration transaction commits. This
 * migration does not block reads.
 * Idempotent (IF NOT EXISTS), as the migration rules in epic #8 require.
 */
export class AddBreakdownAnalyticsIndexes1782000220000 implements MigrationInterface {
  name = 'AddBreakdownAnalyticsIndexes1782000220000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_work_order_tenant_type_created" ON "work_order" ("tenant_id", "type", "created_at");
      CREATE INDEX IF NOT EXISTS "IDX_work_order_asset_tenant_work_order" ON "work_order_asset" ("tenant_id", "work_order_id");
      CREATE INDEX IF NOT EXISTS "IDX_wo_task_tenant_work_order" ON "wo_task" ("tenant_id", "work_order_id");
      CREATE INDEX IF NOT EXISTS "IDX_wo_task_assignment_tenant_task" ON "wo_task_assignment" ("tenant_id", "wo_task_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_wo_task_assignment_tenant_task"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_wo_task_tenant_work_order"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_work_order_asset_tenant_work_order"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_work_order_tenant_type_created"`);
  }
}
