import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEvidenceRecordsTable1781000030000 implements MigrationInterface {
  name = 'AddEvidenceRecordsTable1781000030000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE evidence_records (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id           UUID NOT NULL,
        instance_id         UUID NOT NULL REFERENCES process_workflow_instances(id),
        stage_definition_id VARCHAR NOT NULL,
        blob_key            VARCHAR NOT NULL,
        blob_sha256         CHAR(64) NOT NULL,
        mime_type           VARCHAR NOT NULL,
        size_bytes          BIGINT NOT NULL,
        uploaded_by         VARCHAR NOT NULL,
        uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        verified_at         TIMESTAMPTZ,
        idempotency_key     VARCHAR NOT NULL,
        UNIQUE (tenant_id, idempotency_key)
      );

      CREATE INDEX IF NOT EXISTS idx_evr_instance ON evidence_records (tenant_id, instance_id);
      CREATE INDEX IF NOT EXISTS idx_evr_stage ON evidence_records (tenant_id, instance_id, stage_definition_id);
      CREATE INDEX IF NOT EXISTS idx_evr_idem ON evidence_records (tenant_id, idempotency_key);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS evidence_records`);
  }
}
