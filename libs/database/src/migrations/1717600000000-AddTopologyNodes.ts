import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 0.1 — Operational Topology Model.
 *
 * Creates the `topology_node` table representing the hierarchical
 * Enterprise → Site → Plant/Hospital → Building → Line/Ward/Unit → Zone →
 * Asset structure.
 *
 * Backfills every existing `site` row as a `topology_node` of type 'site' so
 * manufacturing tenants keep working without any code change. New tenants
 * (hospitals especially) can build the full hierarchy.
 *
 * Also adds `topology_node_id` (nullable) to `asset` so an asset can be pinned
 * to its deepest topology node (Zone). Existing assets keep their flat
 * `site_id` reference; the new column is optional and additive.
 */
export class AddTopologyNodes1717600000000 implements MigrationInterface {
  name = 'AddTopologyNodes1717600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create enum type for node_type
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "topology_node_type_enum" AS ENUM (
          'enterprise', 'site', 'plant_hospital', 'building',
          'line_ward_unit', 'zone'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // 2. Create topology_node table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "topology_node" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
        "deleted_at" timestamp with time zone,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "parent_id" uuid REFERENCES "topology_node"("id") ON DELETE RESTRICT,
        "node_type" "topology_node_type_enum" NOT NULL,
        "name" varchar NOT NULL,
        "code" varchar(64) NOT NULL,
        "materialized_path" text NOT NULL,
        "attributes" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "latitude" numeric(10, 7),
        "longitude" numeric(10, 7)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_topology_node_tenant" ON "topology_node" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_topology_node_tenant_parent" ON "topology_node" ("tenant_id", "parent_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_topology_node_tenant_type" ON "topology_node" ("tenant_id", "node_type")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_topology_node_tenant_path" ON "topology_node" ("tenant_id", "materialized_path")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_topology_node_tenant_code" ON "topology_node" ("tenant_id", "code") WHERE "is_deleted" = false`);

    // 3. Add topology_node_id (nullable) to asset
    await queryRunner.query(`
      ALTER TABLE "asset"
      ADD COLUMN IF NOT EXISTS "topology_node_id" uuid REFERENCES "topology_node"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_asset_topology_node" ON "asset" ("tenant_id", "topology_node_id")
    `);

    // 4. Backfill: every existing site becomes a topology_node of type 'site'.
    //    Reuse the site's id as the topology node id so referential links from
    //    asset.site_id remain semantically consistent (site_id IS the topology
    //    node id for backfilled rows). New non-site nodes get fresh UUIDs.
    //
    //    Guarded on site.site_type, which the current entity model no longer
    //    defines. This is a backfill of pre-existing rows: on a fresh database
    //    "site" is empty and it would copy nothing, but Postgres resolves
    //    column references at parse time and rejects the statement outright.
    if (await queryRunner.hasColumn('site', 'site_type')) {
    await queryRunner.query(`
      INSERT INTO "topology_node"
        ("id", "tenant_id", "parent_id", "node_type", "name", "code",
         "materialized_path", "attributes", "is_active", "latitude", "longitude")
      SELECT
        s."id",
        s."tenant_id",
        NULL,
        'site'::topology_node_type_enum,
        s."name",
        UPPER(REGEXP_REPLACE(SUBSTRING(s."name" FROM 1 FOR 60), '\\s+', '-', 'g')) || '-' || SUBSTRING(s."id"::text FROM 1 FOR 6),
        '/' || s."id"::text,
        jsonb_build_object(
          'siteType', s."site_type",
          'address', s."address",
          'geofenceRadiusMeters', s."geofence_radius_meters",
          'backfilledFromSite', true
        ),
        COALESCE(NOT s."is_deleted", true),
        s."latitude",
        s."longitude"
      FROM "site" s
      WHERE NOT EXISTS (
        SELECT 1 FROM "topology_node" t WHERE t."id" = s."id"
      )
    `);

    // 5. For every existing asset that has a site_id, set topology_node_id to
    //    that same id (since the backfilled site IS the topology node).
    //
    //    Inside the same guard as step 4: this is the second half of one
    //    legacy backfill. It also assumes asset.site_id is a uuid, whereas the
    //    current model types it as varchar -- so on a fresh database it fails
    //    the type check even though there are no rows to copy.
    await queryRunner.query(`
      UPDATE "asset"
      SET "topology_node_id" = "site_id"
      WHERE "topology_node_id" IS NULL
        AND "site_id" IS NOT NULL
    `);
    } // end legacy-site backfill guard
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_asset_topology_node"`);
    await queryRunner.query(`ALTER TABLE "asset" DROP COLUMN IF EXISTS "topology_node_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_topology_node_tenant_code"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_topology_node_tenant_path"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_topology_node_tenant_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_topology_node_tenant_parent"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_topology_node_tenant"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "topology_node"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "topology_node_type_enum"`);
  }
}
