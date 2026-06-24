import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiSuggestionTables1718100000000 implements MigrationInterface {
  name = 'AddAiSuggestionTables1718100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_suggestions" (
        "id"                UUID          NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"         UUID          NOT NULL,
        "suggestion_type"   VARCHAR(50)   NOT NULL,
        "source_model_key"  VARCHAR(100)  NOT NULL,
        "source_prompt_id"  VARCHAR(255),
        "confidence"        FLOAT         NOT NULL DEFAULT 0,
        "payload"           JSONB         NOT NULL DEFAULT '{}',
        "status"            VARCHAR(30)   NOT NULL DEFAULT 'proposed',
        "explanation"       TEXT          NOT NULL,
        "rollback_policy"   TEXT,
        "asset_id"          UUID,
        "work_order_id"     UUID,
        "proposed_at"       TIMESTAMPTZ   NOT NULL,
        "expires_at"        TIMESTAMPTZ,
        "decided_by"        VARCHAR(255),
        "decided_at"        TIMESTAMPTZ,
        "decision_reason"   TEXT,
        "is_deleted"        BOOLEAN       NOT NULL DEFAULT false,
        "created_at"        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_ai_suggestions" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_suggestions_tenant_status"
        ON "ai_suggestions" ("tenant_id", "status");
      CREATE INDEX IF NOT EXISTS "IDX_ai_suggestions_tenant_asset"
        ON "ai_suggestions" ("tenant_id", "asset_id");
      CREATE INDEX IF NOT EXISTS "IDX_ai_suggestions_tenant_proposed"
        ON "ai_suggestions" ("tenant_id", "proposed_at");
      CREATE INDEX IF NOT EXISTS "IDX_ai_suggestions_expires"
        ON "ai_suggestions" ("expires_at") WHERE "status" = 'proposed';
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_suggestion_policies" (
        "id"                        UUID          NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id"                 UUID          NOT NULL,
        "suggestion_type"           VARCHAR(50)   NOT NULL,
        "requires_approval"         BOOLEAN       NOT NULL DEFAULT true,
        "min_confidence_for_auto"   FLOAT         NOT NULL DEFAULT 1.0,
        "approver_role_type"        VARCHAR(100),
        "expiry_minutes"            INTEGER       NOT NULL DEFAULT 1440,
        "is_active"                 BOOLEAN       NOT NULL DEFAULT true,
        "is_deleted"                BOOLEAN       NOT NULL DEFAULT false,
        "created_at"                TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_ai_suggestion_policies" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_ai_suggestion_policies_type"
          UNIQUE ("tenant_id", "suggestion_type")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_suggestion_policies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_suggestions"`);
  }
}
