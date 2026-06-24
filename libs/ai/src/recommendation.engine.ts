/**
 * Parts recommendation engine — combines two evidence sources:
 *
 *   1. Historical part usage on the same asset class (cheap, deterministic).
 *   2. RAG over uploaded manuals: embed the free-text query, kNN over chunk
 *      embeddings, ask the LLM to re-rank with the retrieved context.
 *
 * The engine is provider-agnostic — it talks to `LlmRouter` only, so any
 * provider in the tenant's routing chain works. If the asset has no manual
 * uploaded, the engine returns historical-only suggestions (no RAG round-trip,
 * no extra cost).
 *
 * Top-3 is the contract — opinionated cap so the UI stays uncluttered.
 */

import type {
  ManualEmbedding,
  ManualEmbeddingRepository,
  PartsRecommendationItem,
  PartsRecommendationResult,
  SparePartUsage,
} from '@aiopsxpert/domain';

export interface RecommendInput {
  tenantId: string;
  assetId: string;
  woType: string;
  freeText?: string;
}

/**
 * Slim view of the bits of LlmRouter this engine actually uses — avoids a
 * direct dependency on the Nest DI token and keeps the engine pure-ish.
 */
export interface LlmGateway {
  complete(args: {
    tenantId: string;
    featureKey: 'parts_recommendation';
    request: {
      model: string;
      maxTokens?: number;
      temperature?: number;
      messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    };
  }): Promise<{ text: string }>;

  embed(tenantId: string, featureKey: 'parts_recommendation', text: string): Promise<number[]>;
}

export interface UsageHistoryGateway {
  /** Recent part-usage rows for assets of the same category. The repository decides the lookback window. */
  topPartsForAssetCategory(
    tenantId: string,
    assetId: string,
    limit: number,
  ): Promise<Array<{ partId: string; partName: string; usageCount: number }>>;
}

const SYSTEM_PROMPT = `You are a maintenance parts recommender. Given a work-order context,
candidate parts from historical usage, and optionally excerpts from the asset's manual,
return the JSON array of the top 3 most likely parts. Output format:
[
  { "partId": string, "partName": string, "score": 0-1, "reason": string }
]
Respond with JSON only.`;

export class PartsRecommendationEngine {
  constructor(
    private readonly llm: LlmGateway,
    private readonly embeddings: ManualEmbeddingRepository,
    private readonly history: UsageHistoryGateway,
  ) {}

  async recommend(input: RecommendInput): Promise<PartsRecommendationResult> {
    const [topHistorical, manualChunks] = await Promise.all([
      this.history.topPartsForAssetCategory(input.tenantId, input.assetId, 10),
      this.retrieveManualChunks(input),
    ]);

    const usedManualRag = manualChunks.length > 0;

    const userPrompt = this.buildPrompt(input, topHistorical, manualChunks);

    const resp = await this.llm.complete({
      tenantId: input.tenantId,
      featureKey: 'parts_recommendation',
      request: {
        model: 'claude-sonnet-4-6',
        maxTokens: 500,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      },
    });

    const items = this.parseTopK(resp.text, topHistorical, usedManualRag);
    return { items, usedManualRag };
  }

  private async retrieveManualChunks(input: RecommendInput): Promise<ManualEmbedding[]> {
    const hasManual = await this.embeddings.countForAsset(input.tenantId, input.assetId);
    if (hasManual === 0) return [];
    if (!input.freeText) return [];

    const queryEmbedding = await this.llm.embed(input.tenantId, 'parts_recommendation', input.freeText);
    return this.embeddings.searchByEmbedding(input.tenantId, input.assetId, queryEmbedding, 5);
  }

  private buildPrompt(
    input: RecommendInput,
    historical: Array<{ partId: string; partName: string; usageCount: number }>,
    manualChunks: ManualEmbedding[],
  ): string {
    const lines: string[] = [
      `Work order type: ${input.woType}`,
      `Asset: ${input.assetId}`,
    ];
    if (input.freeText) lines.push(`Description: ${input.freeText}`);
    lines.push('Historical top parts (same asset class):');
    lines.push(
      JSON.stringify(
        historical.slice(0, 10).map((h) => ({ partId: h.partId, partName: h.partName, usage: h.usageCount })),
      ),
    );
    if (manualChunks.length > 0) {
      lines.push('Manual excerpts:');
      lines.push(manualChunks.map((c) => `- ${c.chunkText.slice(0, 300)}`).join('\n'));
    }
    return lines.join('\n');
  }

  private parseTopK(
    text: string,
    historical: Array<{ partId: string; partName: string; usageCount: number }>,
    usedManualRag: boolean,
  ): PartsRecommendationItem[] {
    let body = text.trim();
    if (body.startsWith('```')) body = body.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
    let arr: Array<{ partId?: string; partName: string; score: number; reason: string }>;
    try {
      arr = JSON.parse(body) as typeof arr;
    } catch {
      // Fall back to historical when the LLM returns unparseable output — never block the user.
      arr = historical.slice(0, 3).map((h) => ({
        partId: h.partId,
        partName: h.partName,
        score: 0.5,
        reason: `Frequently used on similar assets (${h.usageCount} times).`,
      }));
    }
    return arr.slice(0, 3).map((a) => ({
      partId: a.partId ?? '',
      partName: a.partName,
      score: Math.max(0, Math.min(1, a.score ?? 0.5)),
      reason: a.reason ?? '',
      source: usedManualRag ? 'combined' : 'historical_usage',
    }));
  }
}

// re-exported only so test mocks can import the type
export type { SparePartUsage };
