/**
 * Shapes returned by the Month 5 AI Parity features.
 *
 * These are domain-level value objects — no entity, no repository. Persistence
 * (if any) is the feature service's call.
 */

export interface SuggestedPart {
  partId?: string;
  partName: string;
  qty: number;
  /** Plain-language reason chosen by the LLM. Always present so the UI can show "why". */
  reason?: string;
}

export interface WoDraftResult {
  title: string;
  type: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  suggestedAssetId?: string;
  suggestedParts: SuggestedPart[];
  /** 0–1. Anything below ~0.6 should warn the user before submit. */
  confidence: number;
  /** Raw LLM rationale — useful for audit + tuning prompts. */
  rationale?: string;
}

export interface WoSummaryKeyEvent {
  at: Date;
  label: string;
}

export interface WoSummaryResult {
  woId: string;
  inferredRootCause: string;
  keyEvents: WoSummaryKeyEvent[];
  timeToResolveHours?: number;
  partsUsed: Array<{ partId: string; name: string; qty: number }>;
  summary: string;
  /** Stamped at compute time — clients should ignore cached results older than `wo.updatedAt`. */
  computedAt: Date;
}

export interface PartsRecommendationItem {
  partId: string;
  partName: string;
  /** 0–1 ranking score. Top-3 are returned. */
  score: number;
  reason: string;
  /** Where the recommendation came from. */
  source: 'historical_usage' | 'manual_rag' | 'combined';
}

export interface PartsRecommendationResult {
  items: PartsRecommendationItem[];
  /** Whether a manual was used (RAG path) — informs the UI footer. */
  usedManualRag: boolean;
}

/**
 * One chunk of an asset's uploaded maintenance manual, embedded for RAG.
 * Stored in `manual_embedding`.
 */
export interface ManualEmbedding {
  id: string;
  tenantId: string;
  assetId: string;
  chunkText: string;
  /**
   * 1536-dim embedding vector. Stored as `vector(1536)` when pgvector is
   * available, otherwise as a JSON array string (see migration).
   */
  embedding: number[];
  sourceDocId: string;
  createdAt: Date;
}

export const MANUAL_EMBEDDING_REPOSITORY = 'MANUAL_EMBEDDING_REPOSITORY';

export interface ManualEmbeddingRepository {
  saveMany(rows: ManualEmbedding[]): Promise<void>;
  /** Cosine-similarity top-k. The repo decides whether to use pgvector or fall back to in-memory cosine. */
  searchByEmbedding(tenantId: string, assetId: string, embedding: number[], k: number): Promise<ManualEmbedding[]>;
  countForAsset(tenantId: string, assetId: string): Promise<number>;
}
