import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

/**
 * Embedded chunk of an asset's uploaded maintenance manual.
 *
 * The `embedding` column is stored as a JSON-serialized number[] (text). When
 * pgvector is available the migration also creates a `vector(1536)` column +
 * IVFFlat index, and the repository's `searchByEmbedding` can be upgraded to
 * use ANN search. For v1 the repository does in-memory cosine over the rows
 * for an asset — which is fine because chunks-per-asset is small.
 */
@Entity({ name: 'manual_embedding' })
@Index('idx_manual_embedding_asset', ['tenantId', 'assetId'])
export class ManualEmbeddingEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'chunk_text', type: 'text' })
  chunkText!: string;

  /** JSON-serialised number[] of length 1536. */
  @Column({ name: 'embedding', type: 'text' })
  embedding!: string;

  @Column({ name: 'source_doc_id', type: 'uuid' })
  sourceDocId!: string;
}
