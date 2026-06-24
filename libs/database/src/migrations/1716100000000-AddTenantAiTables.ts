import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the three AI infrastructure tables introduced for the months 4-9 roadmap:
 *
 *   - tenant_ai_credential       per-tenant LLM provider credentials with envelope-
 *                                encrypted api_key_ciphertext. Multiple credentials
 *                                per (tenant, provider) supported via account_label.
 *
 *   - tenant_ai_feature_routing  maps (tenant_id, feature_key, priority) → credential
 *                                + model. Composite PK so a feature can have a fallback
 *                                chain (priority 1 = primary, 2 = first fallback, etc).
 *
 *   - tenant_ai_usage_log        append-only audit + cost trail. Indexed for the
 *                                router's month-to-date cost rollup and the Usage tab.
 *
 * Pgcrypto extension is enabled for `gen_random_uuid()` — kept idempotent so re-runs
 * are safe on environments where it is already enabled.
 */
export class AddTenantAiTables1716100000000 implements MigrationInterface {
  name = 'AddTenantAiTables1716100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    // ── credentials ────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_ai_credential" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" int NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "provider" varchar(32) NOT NULL,
        "account_label" varchar(100) NULL,
        "api_key_ciphertext" bytea NOT NULL,
        "endpoint_url" varchar(500) NULL,
        "organization_id" varchar(200) NULL,
        "is_byok" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "cost_cap_monthly" numeric(12,2) NULL,
        "rotated_at" timestamptz NULL,
        CONSTRAINT "uq_tenant_ai_credential_label"
          UNIQUE ("tenant_id", "provider", "account_label")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tenant_ai_credential_tenant" ON "tenant_ai_credential" ("tenant_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tenant_ai_credential_active" ON "tenant_ai_credential" ("tenant_id", "is_active")`,
    );

    // ── routing ────────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_ai_feature_routing" (
        "tenant_id" uuid NOT NULL,
        "feature_key" varchar(50) NOT NULL,
        "priority" int NOT NULL,
        "credential_id" uuid NOT NULL,
        "model_id" varchar(100) NOT NULL,
        "max_tokens" int NULL,
        "temperature" numeric(3,2) NULL,
        PRIMARY KEY ("tenant_id", "feature_key", "priority"),
        CONSTRAINT "fk_tenant_ai_routing_credential"
          FOREIGN KEY ("credential_id") REFERENCES "tenant_ai_credential" ("id")
          ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tenant_ai_routing_tenant_feature" ON "tenant_ai_feature_routing" ("tenant_id", "feature_key")`,
    );

    // ── usage log ──────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_ai_usage_log" (
        "id" bigserial PRIMARY KEY,
        "tenant_id" uuid NOT NULL,
        "credential_id" uuid NOT NULL,
        "feature_key" varchar(50) NOT NULL,
        "model_id" varchar(100) NOT NULL,
        "prompt_tokens" int NULL,
        "completion_tokens" int NULL,
        "cost_usd" numeric(12,6) NULL,
        "latency_ms" int NULL,
        "status" varchar(20) NOT NULL,
        "request_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tenant_ai_usage_tenant_time" ON "tenant_ai_usage_log" ("tenant_id", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tenant_ai_usage_credential_time" ON "tenant_ai_usage_log" ("credential_id", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_ai_usage_log"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_ai_feature_routing"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_ai_credential"`);
  }
}
