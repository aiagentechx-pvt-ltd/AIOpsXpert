import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProcessWorkflowDefinitionTables1781000000000 implements MigrationInterface {
  name = 'AddProcessWorkflowDefinitionTables1781000000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE workflow_definitions (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id         UUID NOT NULL,
        code              VARCHAR NOT NULL,
        name              VARCHAR NOT NULL,
        category          VARCHAR NOT NULL,
        description       TEXT,
        is_active         BOOLEAN NOT NULL DEFAULT TRUE,
        created_by        VARCHAR NOT NULL,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (tenant_id, code)
      );
      CREATE INDEX IF NOT EXISTS idx_wfdef_tenant ON workflow_definitions (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_wfdef_active ON workflow_definitions (tenant_id, is_active);
    `);

    await runner.query(`
      CREATE TABLE workflow_definition_versions (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id         UUID NOT NULL,
        definition_id     UUID NOT NULL REFERENCES workflow_definitions(id),
        version_number    INT NOT NULL,
        display_name      VARCHAR NOT NULL,
        stages            JSONB NOT NULL DEFAULT '[]',
        frozen_at         TIMESTAMPTZ,
        frozen_by         VARCHAR,
        created_by        VARCHAR NOT NULL,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (tenant_id, definition_id, version_number)
      );
      CREATE INDEX IF NOT EXISTS idx_wfdefver_definition ON workflow_definition_versions (tenant_id, definition_id);
      CREATE INDEX IF NOT EXISTS idx_wfdefver_active ON workflow_definition_versions (tenant_id, definition_id, frozen_at)
        WHERE frozen_at IS NOT NULL;
    `);

    await runner.query(`
      CREATE TABLE definition_overlays (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id         UUID NOT NULL,
        definition_id     UUID NOT NULL REFERENCES workflow_definitions(id),
        version_id        UUID REFERENCES workflow_definition_versions(id),
        overlay_json      JSONB NOT NULL DEFAULT '{}',
        applied_by        VARCHAR NOT NULL,
        applied_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_defoverlay_def ON definition_overlays (tenant_id, definition_id);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS definition_overlays`);
    await runner.query(`DROP TABLE IF EXISTS workflow_definition_versions`);
    await runner.query(`DROP TABLE IF EXISTS workflow_definitions`);
  }
}
