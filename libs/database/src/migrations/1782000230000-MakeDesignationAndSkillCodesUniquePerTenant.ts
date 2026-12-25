import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Designation and skill codes become unique per tenant instead of across all tenants (#255).
 *
 * Migrations here only add. This one also drops two constraints, because the rule on
 * `code` alone is what stops a second tenant from using a code. The new rule is less
 * strict, so every stored row already meets it, and it is in place before the old one goes.
 *
 * The two `UQ_<hash>` names are the old rules on `code` alone, from `BaselineSchema`.
 * Guarded by constraint name, so a re-run after a partial failure is safe.
 */
export class MakeDesignationAndSkillCodesUniquePerTenant1782000230000 implements MigrationInterface {
  name = 'MakeDesignationAndSkillCodesUniquePerTenant1782000230000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'UQ_designations_tenant_code' AND conrelid = 'designations'::regclass
        ) THEN
          ALTER TABLE "designations"
            ADD CONSTRAINT "UQ_designations_tenant_code" UNIQUE ("tenant_id", "code");
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'UQ_skills_tenant_code' AND conrelid = 'skills'::regclass
        ) THEN
          ALTER TABLE "skills"
            ADD CONSTRAINT "UQ_skills_tenant_code" UNIQUE ("tenant_id", "code");
        END IF;
      END $$;

      ALTER TABLE "designations" DROP CONSTRAINT IF EXISTS "UQ_092119e4b89786770c1ec3b7c02";
      ALTER TABLE "skills" DROP CONSTRAINT IF EXISTS "UQ_038684d9432434385638dce158d";
    `);
  }

  /** Stops before any change when tenants share a code, because the old rule cannot hold those rows. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      DECLARE
        shared_designation_codes integer;
        shared_skill_codes integer;
      BEGIN
        SELECT count(*) INTO shared_designation_codes
          FROM (SELECT 1 FROM "designations" GROUP BY "code" HAVING count(*) > 1) AS shared;
        SELECT count(*) INTO shared_skill_codes
          FROM (SELECT 1 FROM "skills" GROUP BY "code" HAVING count(*) > 1) AS shared;

        IF shared_designation_codes > 0 OR shared_skill_codes > 0 THEN
          RAISE EXCEPTION 'Cannot revert: % designation code(s) and % skill code(s) are used by more than one tenant. Nothing was changed.',
            shared_designation_codes, shared_skill_codes;
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'UQ_092119e4b89786770c1ec3b7c02' AND conrelid = 'designations'::regclass
        ) THEN
          ALTER TABLE "designations"
            ADD CONSTRAINT "UQ_092119e4b89786770c1ec3b7c02" UNIQUE ("code");
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'UQ_038684d9432434385638dce158d' AND conrelid = 'skills'::regclass
        ) THEN
          ALTER TABLE "skills"
            ADD CONSTRAINT "UQ_038684d9432434385638dce158d" UNIQUE ("code");
        END IF;
      END $$;

      ALTER TABLE "designations" DROP CONSTRAINT IF EXISTS "UQ_designations_tenant_code";
      ALTER TABLE "skills" DROP CONSTRAINT IF EXISTS "UQ_skills_tenant_code";
    `);
  }
}
