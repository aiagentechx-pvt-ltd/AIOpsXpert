import { describe, expect, it, vi } from 'vitest';
import { PartsRecommendationEngine, type LlmGateway, type UsageHistoryGateway } from './recommendation.engine';
import type { ManualEmbeddingRepository } from '@aiopsxpert/domain';

function makeEmbeddingsRepo(count = 0, search: Array<{ chunkText: string }> = []): ManualEmbeddingRepository {
  return {
    countForAsset: vi.fn().mockResolvedValue(count),
    searchByEmbedding: vi.fn().mockResolvedValue(
      search.map((s, i) => ({
        id: `chunk_${i}`,
        tenantId: 't',
        assetId: 'a',
        chunkText: s.chunkText,
        embedding: [0],
        sourceDocId: 'doc1',
        createdAt: new Date(),
      })),
    ),
    saveMany: vi.fn(),
  };
}

function makeHistory(rows: Array<{ partId: string; partName: string; usageCount: number }>): UsageHistoryGateway {
  return {
    topPartsForAssetCategory: vi.fn().mockResolvedValue(rows),
  };
}

function makeLlm(text: string): LlmGateway {
  return {
    complete: vi.fn().mockResolvedValue({ text }),
    embed: vi.fn().mockResolvedValue([0.1, 0.2, 0.3]),
  };
}

describe('PartsRecommendationEngine', () => {
  it('historical-only path skips RAG when no manual exists', async () => {
    const llm = makeLlm(JSON.stringify([
      { partId: 'p_bearing', partName: 'Bearing 6204', score: 0.8, reason: 'Common on this asset' },
      { partId: 'p_seal', partName: 'Oil Seal', score: 0.5, reason: 'Frequently replaced together' },
    ]));
    const engine = new PartsRecommendationEngine(
      llm,
      makeEmbeddingsRepo(0),
      makeHistory([
        { partId: 'p_bearing', partName: 'Bearing 6204', usageCount: 7 },
        { partId: 'p_seal', partName: 'Oil Seal', usageCount: 3 },
      ]),
    );
    const result = await engine.recommend({ tenantId: 't', assetId: 'a', woType: 'corrective' });
    expect(result.usedManualRag).toBe(false);
    expect(result.items[0].source).toBe('historical_usage');
    expect(llm.embed).not.toHaveBeenCalled();
  });

  it('uses RAG when a manual exists and freeText is provided', async () => {
    const llm = makeLlm(JSON.stringify([
      { partId: 'p_belt', partName: 'V-Belt', score: 0.9, reason: 'Manual specifies belt replacement after 1000h' },
    ]));
    const embeddings = makeEmbeddingsRepo(50, [{ chunkText: 'Replace the drive belt every 1000 operating hours.' }]);
    const engine = new PartsRecommendationEngine(
      llm,
      embeddings,
      makeHistory([{ partId: 'p_belt', partName: 'V-Belt', usageCount: 1 }]),
    );
    const result = await engine.recommend({ tenantId: 't', assetId: 'a', woType: 'preventive', freeText: 'belt squealing' });
    expect(result.usedManualRag).toBe(true);
    expect(result.items[0].source).toBe('combined');
    expect(llm.embed).toHaveBeenCalledOnce();
    expect(embeddings.searchByEmbedding).toHaveBeenCalledOnce();
  });

  it('falls back to historical top-3 when the LLM returns garbage', async () => {
    const llm = makeLlm('this is not json');
    const engine = new PartsRecommendationEngine(
      llm,
      makeEmbeddingsRepo(0),
      makeHistory([
        { partId: 'p_a', partName: 'A', usageCount: 10 },
        { partId: 'p_b', partName: 'B', usageCount: 5 },
        { partId: 'p_c', partName: 'C', usageCount: 3 },
        { partId: 'p_d', partName: 'D', usageCount: 1 },
      ]),
    );
    const result = await engine.recommend({ tenantId: 't', assetId: 'a', woType: 'corrective' });
    expect(result.items).toHaveLength(3);
    expect(result.items[0].partName).toBe('A');
  });

  it('caps results at top-3 even if the LLM returns more', async () => {
    const llm = makeLlm(JSON.stringify([
      { partId: 'a', partName: 'A', score: 0.9, reason: '' },
      { partId: 'b', partName: 'B', score: 0.8, reason: '' },
      { partId: 'c', partName: 'C', score: 0.7, reason: '' },
      { partId: 'd', partName: 'D', score: 0.6, reason: '' },
    ]));
    const engine = new PartsRecommendationEngine(llm, makeEmbeddingsRepo(0), makeHistory([]));
    const result = await engine.recommend({ tenantId: 't', assetId: 'a', woType: 'corrective' });
    expect(result.items).toHaveLength(3);
  });
});
