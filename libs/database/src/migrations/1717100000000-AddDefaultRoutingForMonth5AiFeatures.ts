import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Seed default LLM routing rows for the three Month-5 AI features.
 *
 * For every tenant that already has at least one Claude credential, write a
 * priority=1 routing row for each of: wo_drafting, wo_summary,
 * parts_recommendation. Tenants without a Claude credential are skipped —
 * they have no API key to point at yet.
 *
 * Idempotent via ON CONFLICT DO NOTHING — safe to run multiple times.
 */
export class AddDefaultRoutingForMonth5AiFeatures1717100000000 implements MigrationInterface {
  name = 'AddDefaultRoutingForMonth5AiFeatures1717100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const features: string[] = ['wo_drafting', 'wo_summary', 'parts_recommendation'];
    for (const feature of features) {
      await queryRunner.query(
        `
        INSERT INTO "tenant_ai_feature_routing" ("tenant_id", "feature_key", "priority", "credential_id", "model_id", "max_tokens", "temperature")
        SELECT
          c."tenant_id",
          $1,
          1,
          c."id",
          'claude-sonnet-4-6',
          800,
          0.2
        FROM "tenant_ai_credential" c
        WHERE c."provider" = 'claude' AND c."is_active" = true
        ON CONFLICT DO NOTHING
        `,
        [feature],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "tenant_ai_feature_routing" WHERE "feature_key" IN ('wo_drafting','wo_summary','parts_recommendation') AND "model_id" = 'claude-sonnet-4-6' AND "priority" = 1`,
    );
  }
}
