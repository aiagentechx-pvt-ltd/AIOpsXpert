import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBatchAggregateStub1781000040000 implements MigrationInterface {
  name = 'AddBatchAggregateStub1781000040000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TYPE batch_status_enum AS ENUM (
        'planned', 'in_clearance', 'cleared', 'in_production', 'completed', 'rejected'
      );

      CREATE TABLE batches (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id         UUID NOT NULL,
        batch_number      VARCHAR NOT NULL,
        product_code      VARCHAR NOT NULL,
        product_name      VARCHAR,
        status            batch_status_enum NOT NULL DEFAULT 'planned',
        target_quantity   NUMERIC,
        actual_quantity   NUMERIC,
        unit_of_measure   VARCHAR,
        started_at        TIMESTAMPTZ,
        completed_at      TIMESTAMPTZ,
        created_by        VARCHAR NOT NULL,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (tenant_id, batch_number)
      );
      CREATE INDEX IF NOT EXISTS idx_batch_tenant ON batches (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_batch_status ON batches (tenant_id, status);
      CREATE INDEX IF NOT EXISTS idx_batch_product ON batches (tenant_id, product_code);
    `);

    await runner.query(`
      CREATE TABLE batch_asset_links (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id   UUID NOT NULL,
        batch_id    UUID NOT NULL REFERENCES batches(id),
        asset_id    UUID NOT NULL,
        linked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        linked_by   VARCHAR NOT NULL,
        UNIQUE (tenant_id, batch_id, asset_id)
      );
      CREATE INDEX IF NOT EXISTS idx_bal_batch ON batch_asset_links (tenant_id, batch_id);
      CREATE INDEX IF NOT EXISTS idx_bal_asset ON batch_asset_links (tenant_id, asset_id);
    `);

    // Line clearance records aggregate (Wave 2 service depends on this table)
    await runner.query(`
      CREATE TYPE lc_status_enum AS ENUM ('in_progress', 'completed', 'rejected');

      CREATE TABLE line_clearance_records (
        id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id                   UUID NOT NULL,
        process_workflow_instance_id UUID NOT NULL REFERENCES process_workflow_instances(id),
        batch_id                    UUID REFERENCES batches(id),
        topology_node_id            UUID,
        asset_id                    UUID,
        status                      lc_status_enum NOT NULL DEFAULT 'in_progress',
        started_at                  TIMESTAMPTZ NOT NULL,
        completed_at                TIMESTAMPTZ,
        operator_user_id            VARCHAR NOT NULL,
        operator_notes              TEXT,
        qa_remarks                  TEXT,
        created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_lc_tenant ON line_clearance_records (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_lc_instance ON line_clearance_records (tenant_id, process_workflow_instance_id);
      CREATE INDEX IF NOT EXISTS idx_lc_batch ON line_clearance_records (tenant_id, batch_id);
      CREATE INDEX IF NOT EXISTS idx_lc_asset ON line_clearance_records (tenant_id, asset_id);
      CREATE INDEX IF NOT EXISTS idx_lc_topology ON line_clearance_records (tenant_id, topology_node_id);
      CREATE INDEX IF NOT EXISTS idx_lc_status ON line_clearance_records (tenant_id, status);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS line_clearance_records`);
    await runner.query(`DROP TYPE IF EXISTS lc_status_enum`);
    await runner.query(`DROP TABLE IF EXISTS batch_asset_links`);
    await runner.query(`DROP TABLE IF EXISTS batches`);
    await runner.query(`DROP TYPE IF EXISTS batch_status_enum`);
  }
}
