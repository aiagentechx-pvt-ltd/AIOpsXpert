import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiUsageLogTraceFields1716300000000 implements MigrationInterface {
  name = 'AddAiUsageLogTraceFields1716300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tenant_ai_usage_log
        ADD COLUMN IF NOT EXISTS correlation_id VARCHAR(100),
        ADD COLUMN IF NOT EXISTS trace_id      VARCHAR(100),
        ADD COLUMN IF NOT EXISTS user_id       UUID
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tenant_ai_usage_log
        DROP COLUMN IF EXISTS correlation_id,
        DROP COLUMN IF EXISTS trace_id,
        DROP COLUMN IF EXISTS user_id
    `);
  }
}
