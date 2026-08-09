import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEhsTables1780100000000 implements MigrationInterface {
  name = 'AddEhsTables1780100000000';

  async up(runner: QueryRunner): Promise<void> {
    // ─── EHS Incident Reports ─────────────────────────────────────────────
    await runner.query(`
      CREATE TYPE ehs_incident_severity_enum AS ENUM ('minor', 'moderate', 'major', 'critical', 'fatality');
      CREATE TYPE ehs_incident_status_enum AS ENUM ('reported', 'investigating', 'action_taken', 'closed');

      CREATE TABLE ehs_incident_reports (
        id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id             UUID NOT NULL,
        title                 VARCHAR NOT NULL,
        description           TEXT NOT NULL,
        severity              ehs_incident_severity_enum NOT NULL,
        status                ehs_incident_status_enum NOT NULL DEFAULT 'reported',
        incident_at           TIMESTAMPTZ NOT NULL,
        location_site_id      UUID,
        location_description  TEXT,
        latitude              FLOAT,
        longitude             FLOAT,
        involved_person_ids   JSONB NOT NULL DEFAULT '[]',
        affected_asset_ids    JSONB NOT NULL DEFAULT '[]',
        linked_work_order_id  UUID,
        photo_urls            JSONB NOT NULL DEFAULT '[]',
        root_cause            TEXT,
        corrective_actions    TEXT,
        reported_by_id        VARCHAR NOT NULL,
        investigated_by_id    VARCHAR,
        closed_by_id          VARCHAR,
        closed_at             TIMESTAMPTZ,
        factory_act_section   VARCHAR,
        version               INT NOT NULL DEFAULT 1,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at            TIMESTAMPTZ,
        is_deleted            BOOLEAN NOT NULL DEFAULT FALSE,
        created_by            VARCHAR,
        updated_by            VARCHAR
      );
      CREATE INDEX IF NOT EXISTS idx_ehs_incident_tenant ON ehs_incident_reports (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_ehs_incident_site ON ehs_incident_reports (location_site_id);
      CREATE INDEX IF NOT EXISTS idx_ehs_incident_wo ON ehs_incident_reports (linked_work_order_id);
      CREATE INDEX IF NOT EXISTS idx_ehs_incident_at ON ehs_incident_reports (incident_at DESC);
    `);

    // ─── Near-Miss Reports ────────────────────────────────────────────────
    await runner.query(`
      CREATE TYPE near_miss_category_enum AS ENUM ('hazardous_condition', 'unsafe_act', 'equipment_failure', 'environmental', 'ergonomic', 'other');

      CREATE TABLE near_miss_reports (
        id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id             UUID NOT NULL,
        description           TEXT NOT NULL,
        category              near_miss_category_enum NOT NULL,
        incident_at           TIMESTAMPTZ NOT NULL,
        location_site_id      UUID,
        location_description  TEXT,
        latitude              FLOAT,
        longitude             FLOAT,
        affected_asset_ids    JSONB NOT NULL DEFAULT '[]',
        photo_urls            JSONB NOT NULL DEFAULT '[]',
        immediate_action      TEXT NOT NULL,
        reported_by_id        VARCHAR NOT NULL,
        version               INT NOT NULL DEFAULT 1,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at            TIMESTAMPTZ,
        is_deleted            BOOLEAN NOT NULL DEFAULT FALSE,
        created_by            VARCHAR,
        updated_by            VARCHAR
      );
      CREATE INDEX IF NOT EXISTS idx_near_miss_tenant ON near_miss_reports (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_near_miss_site ON near_miss_reports (location_site_id);
      CREATE INDEX IF NOT EXISTS idx_near_miss_at ON near_miss_reports (incident_at DESC);
    `);

    // ─── Job Safety Analyses ──────────────────────────────────────────────
    await runner.query(`
      CREATE TYPE jsa_status_enum AS ENUM ('draft', 'approved', 'active', 'completed');

      CREATE TABLE job_safety_analyses (
        id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id             UUID NOT NULL,
        title                 VARCHAR NOT NULL,
        work_description      TEXT NOT NULL,
        status                jsa_status_enum NOT NULL DEFAULT 'draft',
        linked_work_order_id  UUID,
        linked_asset_id       UUID,
        required_ppe          JSONB NOT NULL DEFAULT '[]',
        hazards               JSONB NOT NULL DEFAULT '[]',
        approved_by_id        VARCHAR,
        approved_at           TIMESTAMPTZ,
        completed_at          TIMESTAMPTZ,
        created_by_id         VARCHAR NOT NULL,
        version               INT NOT NULL DEFAULT 1,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at            TIMESTAMPTZ,
        is_deleted            BOOLEAN NOT NULL DEFAULT FALSE,
        created_by            VARCHAR,
        updated_by            VARCHAR
      );
      CREATE INDEX IF NOT EXISTS idx_jsa_tenant ON job_safety_analyses (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_jsa_wo ON job_safety_analyses (linked_work_order_id);
      CREATE INDEX IF NOT EXISTS idx_jsa_asset ON job_safety_analyses (linked_asset_id);
    `);

    // ─── Safety Checklists ────────────────────────────────────────────────
    await runner.query(`
      CREATE TYPE safety_checklist_status_enum AS ENUM ('pending', 'in_progress', 'completed', 'overdue');

      CREATE TABLE safety_checklists (
        id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id             UUID NOT NULL,
        title                 VARCHAR NOT NULL,
        status                safety_checklist_status_enum NOT NULL DEFAULT 'pending',
        site_id               UUID,
        scheduled_at          TIMESTAMPTZ,
        completed_at          TIMESTAMPTZ,
        assigned_to_id        VARCHAR,
        items                 JSONB NOT NULL DEFAULT '[]',
        linked_template_id    UUID,
        factory_act_section   VARCHAR,
        version               INT NOT NULL DEFAULT 1,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at            TIMESTAMPTZ,
        is_deleted            BOOLEAN NOT NULL DEFAULT FALSE,
        created_by            VARCHAR,
        updated_by            VARCHAR
      );
      CREATE INDEX IF NOT EXISTS idx_safety_checklist_tenant ON safety_checklists (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_safety_checklist_site ON safety_checklists (site_id);
      CREATE INDEX IF NOT EXISTS idx_safety_checklist_scheduled ON safety_checklists (scheduled_at ASC);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS safety_checklists`);
    await runner.query(`DROP TYPE IF EXISTS safety_checklist_status_enum`);
    await runner.query(`DROP TABLE IF EXISTS job_safety_analyses`);
    await runner.query(`DROP TYPE IF EXISTS jsa_status_enum`);
    await runner.query(`DROP TABLE IF EXISTS near_miss_reports`);
    await runner.query(`DROP TYPE IF EXISTS near_miss_category_enum`);
    await runner.query(`DROP TABLE IF EXISTS ehs_incident_reports`);
    await runner.query(`DROP TYPE IF EXISTS ehs_incident_status_enum`);
    await runner.query(`DROP TYPE IF EXISTS ehs_incident_severity_enum`);
  }
}
