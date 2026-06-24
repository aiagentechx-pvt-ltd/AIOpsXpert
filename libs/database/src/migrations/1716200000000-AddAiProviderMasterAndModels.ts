import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates provider_master + model_master and seeds them with the 7 providers and
 * 16 models that were previously hardcoded across libs/ai/src/pricing.ts and the
 * web settings UI. Future model additions ship as new migrations rather than code
 * edits.
 *
 * Idempotent: ON CONFLICT clauses on the inserts so re-running won't duplicate.
 */
export class AddAiProviderMasterAndModels1716200000000 implements MigrationInterface {
  name = 'AddAiProviderMasterAndModels1716200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── provider_master ────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "provider_master" (
        "id" varchar(32) PRIMARY KEY,
        "display_name" varchar(100) NOT NULL,
        "adapter_class" varchar(64) NOT NULL,
        "default_endpoint" varchar(500) NULL,
        "supports_streaming" boolean NOT NULL DEFAULT true,
        "supports_tools" boolean NOT NULL DEFAULT false,
        "supports_embeddings" boolean NOT NULL DEFAULT false,
        "requires_endpoint" boolean NOT NULL DEFAULT false,
        "doc_url" varchar(500) NULL,
        "logo_url" varchar(500) NULL,
        "sort_order" int NOT NULL DEFAULT 100,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // ── model_master ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "model_master" (
        "id" varchar(100) PRIMARY KEY,
        "provider_id" varchar(32) NOT NULL,
        "display_name" varchar(150) NOT NULL,
        "input_per_1m_usd" numeric(10,4) NOT NULL,
        "output_per_1m_usd" numeric(10,4) NOT NULL DEFAULT 0,
        "context_window" int NULL,
        "modality" varchar(20) NOT NULL DEFAULT 'chat',
        "recommended_features" text[] NOT NULL DEFAULT '{}',
        "default_max_tokens" int NULL,
        "default_temperature" numeric(3,2) NULL,
        "deprecated_at" timestamptz NULL,
        "sort_order" int NOT NULL DEFAULT 100,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_model_master_provider"
          FOREIGN KEY ("provider_id") REFERENCES "provider_master" ("id")
          ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_model_master_provider_active" ON "model_master" ("provider_id", "is_active")`,
    );

    // ── seed providers ─────────────────────────────────────────────────────
    await queryRunner.query(`
      INSERT INTO "provider_master"
        (id, display_name, adapter_class, default_endpoint, supports_streaming, supports_tools, supports_embeddings, requires_endpoint, doc_url, sort_order)
      VALUES
        ('claude',        'Anthropic Claude',                  'ClaudeProvider',           'https://api.anthropic.com',                     true, true,  false, false, 'https://docs.anthropic.com/claude/reference/messages_post', 10),
        ('openai',        'OpenAI',                            'OpenAiProvider',           'https://api.openai.com',                        true, true,  true,  false, 'https://platform.openai.com/docs/api-reference',           20),
        ('gemini',        'Google Gemini',                     'GeminiProvider',           'https://generativelanguage.googleapis.com',     true, true,  true,  false, 'https://ai.google.dev/api/rest',                           30),
        ('qwen',          'Alibaba Qwen',                      'QwenProvider',             'https://dashscope-intl.aliyuncs.com',           true, true,  true,  false, 'https://help.aliyun.com/document_detail/2840914.html',     40),
        ('mistral',       'Mistral',                           'MistralProvider',          'https://api.mistral.ai',                        true, true,  true,  false, 'https://docs.mistral.ai/api',                              50),
        ('azure-openai',  'Azure OpenAI',                      'AzureOpenAiProvider',      NULL,                                            true, true,  true,  true,  'https://learn.microsoft.com/azure/ai-services/openai',     60),
        ('self-hosted',   'Self-hosted (OpenAI-compatible)',   'OpenAiCompatibleProvider', NULL,                                            true, true,  true,  true,  NULL,                                                       70)
      ON CONFLICT (id) DO NOTHING
    `);

    // ── seed models ────────────────────────────────────────────────────────
    // Format: id, provider_id, display_name, input_per_1m_usd, output_per_1m_usd,
    //         context_window, modality, recommended_features, default_max_tokens,
    //         default_temperature, sort_order
    //
    // Recommended features encode "which models work well for which features" —
    // surfaced in the RoutingTab as default suggestions.
    await queryRunner.query(`
      INSERT INTO "model_master"
        (id, provider_id, display_name, input_per_1m_usd, output_per_1m_usd, context_window, modality, recommended_features, default_max_tokens, default_temperature, sort_order)
      VALUES
        -- Claude
        ('claude-sonnet-4-6',           'claude',  'Claude Sonnet 4.6',  3.00,  15.00, 200000, 'chat',      ARRAY['wo_drafting','summary','anomaly_explanation','parts_recommendation']::text[], 1024, 0.30, 10),
        ('claude-opus-4-7',             'claude',  'Claude Opus 4.7',    15.00, 75.00, 200000, 'chat',      ARRAY['wo_drafting','anomaly_explanation']::text[],                                  1024, 0.30, 20),
        ('claude-haiku-4-5-20251001',   'claude',  'Claude Haiku 4.5',   1.00,  5.00,  200000, 'chat',      ARRAY['summary','parts_recommendation']::text[],                                     512,  0.30, 30),

        -- OpenAI
        ('gpt-4o',                      'openai',  'GPT-4o',             2.50,  10.00, 128000, 'chat',      ARRAY['wo_drafting','summary','anomaly_explanation','parts_recommendation']::text[], 1024, 0.30, 10),
        ('gpt-4o-mini',                 'openai',  'GPT-4o mini',        0.15,  0.60,  128000, 'chat',      ARRAY['summary','parts_recommendation']::text[],                                     512,  0.30, 20),
        ('o3',                          'openai',  'o3 (reasoning)',     60.00, 240.00,200000, 'chat',      ARRAY['anomaly_explanation']::text[],                                                2048, 0.10, 30),
        ('text-embedding-3-small',      'openai',  'Embedding v3 small', 0.02,  0.00,  NULL,   'embedding', ARRAY['embedding']::text[],                                                          NULL, NULL, 40),
        ('text-embedding-3-large',      'openai',  'Embedding v3 large', 0.13,  0.00,  NULL,   'embedding', ARRAY['embedding']::text[],                                                          NULL, NULL, 50),

        -- Gemini
        ('gemini-2.0-pro',              'gemini',  'Gemini 2.0 Pro',     1.25,  5.00,  2000000,'chat',      ARRAY['wo_drafting','summary']::text[],                                              1024, 0.30, 10),
        ('gemini-2.0-flash',            'gemini',  'Gemini 2.0 Flash',   0.075, 0.30,  1000000,'chat',      ARRAY['summary','parts_recommendation']::text[],                                     512,  0.30, 20),

        -- Qwen
        ('qwen2.5-72b-instruct',        'qwen',    'Qwen 2.5 72B',       0.40,  1.20,  128000, 'chat',      ARRAY['wo_drafting','summary']::text[],                                              1024, 0.30, 10),
        ('qwen-max',                    'qwen',    'Qwen Max',           1.60,  6.40,  32000,  'chat',      ARRAY['anomaly_explanation']::text[],                                                1024, 0.30, 20),

        -- Mistral
        ('mistral-large-latest',        'mistral', 'Mistral Large',      2.00,  6.00,  128000, 'chat',      ARRAY['wo_drafting','anomaly_explanation']::text[],                                  1024, 0.30, 10),
        ('mistral-small-latest',        'mistral', 'Mistral Small',      0.20,  0.60,  32000,  'chat',      ARRAY['summary','parts_recommendation']::text[],                                     512,  0.30, 20),

        -- Cohere-style embedding (used via OpenAI-compatible adapter; documented here)
        ('embed-multilingual-v3.0',     'self-hosted', 'Cohere embed (multilingual v3)', 0.10, 0.00, NULL, 'embedding', ARRAY['embedding']::text[], NULL, NULL, 100)
      ON CONFLICT (id) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "model_master"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "provider_master"`);
  }
}
