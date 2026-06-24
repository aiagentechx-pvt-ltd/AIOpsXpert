import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTenantConfigAirGappedMode1718400000000 implements MigrationInterface {
  name = 'AddTenantConfigAirGappedMode1718400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tenant_config"
        ADD COLUMN IF NOT EXISTS "air_gapped_mode" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "contact_email" varchar(255)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tenant_config" DROP COLUMN IF EXISTS "contact_email"`);
    await queryRunner.query(`ALTER TABLE "tenant_config" DROP COLUMN IF EXISTS "air_gapped_mode"`);
  }
}
