import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 0.2 — Asset Dependency Graph.
 *
 * Edge table capturing "Source asset failure affects Dependent asset" with
 * typed dependency (power/cooling/air/water/gas/data/process/shared_sla) and
 * criticality (hard/soft). Read by the in-memory cascade engine to compute
 * downstream impact and upstream root-cause graphs.
 */
export class AddAssetDependencies1717700000000 implements MigrationInterface {
  name = 'AddAssetDependencies1717700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "asset_dependency_type_enum" AS ENUM (
          'power', 'cooling', 'air', 'water', 'gas', 'data', 'process', 'shared_sla'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "asset_dependency_criticality_enum" AS ENUM ('hard', 'soft');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_dependency" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
        "deleted_at" timestamp with time zone,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "source_asset_id" uuid NOT NULL,
        "dependent_asset_id" uuid NOT NULL,
        "dependency_type" "asset_dependency_type_enum" NOT NULL,
        "criticality" "asset_dependency_criticality_enum" NOT NULL DEFAULT 'hard',
        "notes" text,
        CONSTRAINT "no_self_dependency" CHECK ("source_asset_id" <> "dependent_asset_id")
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_asset_dep_tenant" ON "asset_dependency" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_asset_dep_tenant_source" ON "asset_dependency" ("tenant_id", "source_asset_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_asset_dep_tenant_dependent" ON "asset_dependency" ("tenant_id", "dependent_asset_id")`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_asset_dep_tenant_pair"
      ON "asset_dependency" ("tenant_id", "source_asset_id", "dependent_asset_id")
      WHERE "is_deleted" = false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_asset_dep_tenant_pair"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_dep_tenant_dependent"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_dep_tenant_source"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_dep_tenant"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_dependency"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "asset_dependency_criticality_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "asset_dependency_type_enum"`);
  }
}
