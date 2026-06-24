import { Repository } from 'typeorm';
import { ManualEmbedding, ManualEmbeddingRepository } from '@aiopsxpert/domain';
import { ManualEmbeddingEntity } from '../entities/manual-embedding.entity';

export class TypeOrmManualEmbeddingRepository implements ManualEmbeddingRepository {
  constructor(private readonly repo: Repository<ManualEmbeddingEntity>) {}

  private toDomain(e: ManualEmbeddingEntity): ManualEmbedding {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      chunkText: e.chunkText,
      embedding: JSON.parse(e.embedding) as number[],
      sourceDocId: e.sourceDocId,
      createdAt: e.createdAt,
    };
  }

  async saveMany(rows: ManualEmbedding[]): Promise<void> {
    if (rows.length === 0) return;
    const entities = rows.map((r) => {
      const e = new ManualEmbeddingEntity();
      e.id = r.id;
      e.tenantId = r.tenantId;
      e.assetId = r.assetId;
      e.chunkText = r.chunkText;
      e.embedding = JSON.stringify(r.embedding);
      e.sourceDocId = r.sourceDocId;
      return e;
    });
    await this.repo.save(entities);
  }

  async countForAsset(tenantId: string, assetId: string): Promise<number> {
    return this.repo.count({ where: { tenantId, assetId } });
  }

  async searchByEmbedding(
    tenantId: string,
    assetId: string,
    embedding: number[],
    k: number,
  ): Promise<ManualEmbedding[]> {
    // In-memory cosine over the asset's chunks. Fine while chunks-per-asset is
    // small (manuals are typically dozens to low hundreds of chunks). When the
    // pgvector column is added a follow-up can switch this to ANN search.
    const rows = await this.repo.find({ where: { tenantId, assetId } });
    if (rows.length === 0) return [];

    const scored = rows.map((r) => {
      const vec = JSON.parse(r.embedding) as number[];
      return { row: r, score: cosineSim(embedding, vec) };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, k).map((s) => this.toDomain(s.row));
  }
}

function cosineSim(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
