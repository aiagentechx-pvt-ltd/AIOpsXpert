import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProcessWorkflowInstanceTables1781000010000 implements MigrationInterface {
  name = 'AddProcessWorkflowInstanceTables1781000010000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TYPE pw_instance_status_enum AS ENUM ('in_progress', 'completed', 'rejected', 'aborted');

      CREATE TABLE process_workflow_instances (
        id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id                 UUID NOT NULL,
        definition_version_id     UUID NOT NULL REFERENCES workflow_definition_versions(id),
        topology_node_id          UUID,
        asset_id                  UUID,
        batch_id                  UUID,
        status                    pw_instance_status_enum NOT NULL DEFAULT 'in_progress',
        started_by                VARCHAR NOT NULL,
        started_at                TIMESTAMPTZ NOT NULL,
        completed_at              TIMESTAMPTZ,
        current_stage_id          VARCHAR,
        stages                    JSONB NOT NULL DEFAULT '[]',
        operator_notes            TEXT,
        created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_pwi_tenant ON process_workflow_instances (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_pwi_status ON process_workflow_instances (tenant_id, status);
      CREATE INDEX IF NOT EXISTS idx_pwi_asset ON process_workflow_instances (tenant_id, asset_id);
      CREATE INDEX IF NOT EXISTS idx_pwi_batch ON process_workflow_instances (tenant_id, batch_id);
      CREATE INDEX IF NOT EXISTS idx_pwi_topology ON process_workflow_instances (tenant_id, topology_node_id);
      CREATE INDEX IF NOT EXISTS idx_pwi_started ON process_workflow_instances (tenant_id, started_at DESC);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS process_workflow_instances`);
    await runner.query(`DROP TYPE IF EXISTS pw_instance_status_enum`);
  }
}
