import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIncidentsTable1718000000000 implements MigrationInterface {
  name = 'AddIncidentsTable1718000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "incidents" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar,
        "updated_by" varchar,
        "title" varchar NOT NULL,
        "description" text,
        "status" varchar(30) NOT NULL DEFAULT 'triggered',
        "priority" varchar(20) NOT NULL DEFAULT 'medium',
        "commander_id" varchar,
        "affected_asset_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "linked_work_order_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "linked_escalation_rule_id" varchar,
        "stakeholder_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "triggered_at" TIMESTAMPTZ NOT NULL,
        "acknowledged_at" TIMESTAMPTZ,
        "acknowledged_by" varchar,
        "dispatched_at" TIMESTAMPTZ,
        "contained_at" TIMESTAMPTZ,
        "resolved_at" TIMESTAMPTZ,
        "resolved_by" varchar,
        "resolution_summary" text,
        "reviewed_at" TIMESTAMPTZ,
        "reviewed_by" varchar,
        "post_incident_notes" text
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_incidents_tenant_id"
        ON "incidents" ("tenant_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_incidents_tenant_status"
        ON "incidents" ("tenant_id", "status")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_incidents_tenant_triggered_at"
        ON "incidents" ("tenant_id", "triggered_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_incidents_affected_asset_ids_gin"
        ON "incidents" USING gin ("affected_asset_ids" jsonb_path_ops)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_incidents_affected_asset_ids_gin"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_incidents_tenant_triggered_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_incidents_tenant_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_incidents_tenant_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "incidents"`);
  }
}
