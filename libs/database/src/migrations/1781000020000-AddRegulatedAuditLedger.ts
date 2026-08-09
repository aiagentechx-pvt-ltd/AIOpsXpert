import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRegulatedAuditLedger1781000020000 implements MigrationInterface {
  name = 'AddRegulatedAuditLedger1781000020000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE regulated_audit_ledger (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id           UUID NOT NULL,
        aggregate_type      VARCHAR NOT NULL,
        aggregate_id        UUID NOT NULL,
        sequence            INT NOT NULL,
        event_type          VARCHAR NOT NULL,
        event_id            VARCHAR NOT NULL,
        actor_id            VARCHAR NOT NULL,
        action_detail       JSONB NOT NULL DEFAULT '{}',
        prev_hash           CHAR(64),
        row_hash            CHAR(64) NOT NULL,
        request_id          VARCHAR,
        correlation_id      VARCHAR,
        trace_id            VARCHAR,
        trusted_occurred_at TIMESTAMPTZ NOT NULL,
        device_occurred_at  TIMESTAMPTZ,
        UNIQUE (tenant_id, aggregate_type, aggregate_id, sequence)
      );

      CREATE INDEX IF NOT EXISTS idx_ral_aggregate ON regulated_audit_ledger (tenant_id, aggregate_type, aggregate_id, sequence ASC);
      CREATE INDEX IF NOT EXISTS idx_ral_tenant_time ON regulated_audit_ledger (tenant_id, trusted_occurred_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ral_event ON regulated_audit_ledger (event_id);
    `);

    // Append-only enforcement: block UPDATE and DELETE at the DB level.
    // Application-level guards exist as well (defense in depth).
    await runner.query(`
      CREATE RULE no_update_regulated_audit AS ON UPDATE TO regulated_audit_ledger DO INSTEAD NOTHING;
      CREATE RULE no_delete_regulated_audit AS ON DELETE TO regulated_audit_ledger DO INSTEAD NOTHING;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP RULE IF EXISTS no_delete_regulated_audit ON regulated_audit_ledger`);
    await runner.query(`DROP RULE IF EXISTS no_update_regulated_audit ON regulated_audit_ledger`);
    await runner.query(`DROP TABLE IF EXISTS regulated_audit_ledger`);
  }
}
