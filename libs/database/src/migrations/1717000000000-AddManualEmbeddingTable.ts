import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Manual-embedding table for the parts-recommendation RAG path.
 *
 * Storage strategy: `embedding` is plaintext JSON for portability — the
 * `pgvector` extension is enabled when available, but the repository's
 * search uses in-memory cosine for v1 because chunks-per-asset stay small.
 * A follow-up migration can switch to a true `vector(1536)` column + IVFFlat
 * ANN index once we have enough manual content to need it.
 *
 * Why not enforce pgvector now: many managed-Postgres flavours (e.g. some
 * DigitalOcean tiers, RDS variants) require an out-of-band step to install
 * the extension. Failing the migration on a fresh dev DB would be
 * unfriendly; the try/catch makes the extension nice-to-have, not required.
 */
export class AddManualEmbeddingTable1717000000000 implements MigrationInterface {
  name = 'AddManualEmbeddingTable1717000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    try {
      await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS vector`);
    } catch {
      // Extension not available — proceed with JSON-text fallback storage.
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "manual_embedding" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz NULL,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" varchar NULL,
        "updated_by" varchar NULL,
        "asset_id" uuid NOT NULL,
        "chunk_text" text NOT NULL,
        "embedding" text NOT NULL,
        "source_doc_id" uuid NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_manual_embedding_asset" ON "manual_embedding" ("tenant_id", "asset_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_manual_embedding_asset"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "manual_embedding"`);
  }
}
