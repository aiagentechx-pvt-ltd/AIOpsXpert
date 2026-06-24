/**
 * Model pricing — DB-first with a hardcoded fallback table.
 *
 * Source of truth is `model_master` in the database. The router asks a
 * `PricingResolver` for the rate, which checks the DB first (via a 5-minute Redis
 * cache) and falls back to the static `FALLBACK_PRICING` map below if the model
 * isn't yet catalogued. That way a brand-new model id from a feature flag rollout
 * still gets logged with `cost_usd = 0` rather than crashing.
 *
 * The hardcoded map is intentionally small — anything we actively use should be in
 * `model_master`. The map is here only for:
 *   1. Bootstrap (provider tests when DB isn't reachable),
 *   2. Cost-attribution of an unknown model the operator hasn't catalogued yet.
 *
 * Last reviewed: 2026-05-18.
 */

import type { ModelPricing } from './types';

/**
 * Resolves pricing for a model id. The router injects an implementation backed by
 * `model_master`; tests and one-off scripts can use `FallbackPricingResolver`.
 */
export interface PricingResolver {
  resolve(modelId: string): Promise<ModelPricing>;
}

/** Synchronous fallback for tests / bootstrap. Used by the router when the DB
 *  resolver returns "unknown" or fails. */
export const FALLBACK_PRICING: Record<string, ModelPricing> = {
  // Anthropic
  'claude-sonnet-4-6': { inputPer1M: 3.0, outputPer1M: 15.0 },
  'claude-opus-4-7': { inputPer1M: 15.0, outputPer1M: 75.0 },
  'claude-haiku-4-5-20251001': { inputPer1M: 1.0, outputPer1M: 5.0 },
  // OpenAI
  'gpt-4o': { inputPer1M: 2.5, outputPer1M: 10.0 },
  'gpt-4o-mini': { inputPer1M: 0.15, outputPer1M: 0.6 },
  'o3': { inputPer1M: 60.0, outputPer1M: 240.0 },
  'text-embedding-3-small': { inputPer1M: 0.02, outputPer1M: 0 },
  'text-embedding-3-large': { inputPer1M: 0.13, outputPer1M: 0 },
  // Google
  'gemini-2.0-pro': { inputPer1M: 1.25, outputPer1M: 5.0 },
  'gemini-2.0-flash': { inputPer1M: 0.075, outputPer1M: 0.3 },
  // Qwen
  'qwen2.5-72b-instruct': { inputPer1M: 0.4, outputPer1M: 1.2 },
  'qwen-max': { inputPer1M: 1.6, outputPer1M: 6.4 },
  // Mistral
  'mistral-large-latest': { inputPer1M: 2.0, outputPer1M: 6.0 },
  'mistral-small-latest': { inputPer1M: 0.2, outputPer1M: 0.6 },
  // OpenAI-compatible / self-hosted embedding
  'embed-multilingual-v3.0': { inputPer1M: 0.1, outputPer1M: 0 },
};

const UNKNOWN_MODEL: ModelPricing = { inputPer1M: 0, outputPer1M: 0 };

export class FallbackPricingResolver implements PricingResolver {
  async resolve(modelId: string): Promise<ModelPricing> {
    return FALLBACK_PRICING[modelId] ?? UNKNOWN_MODEL;
  }
}

/**
 * Compute USD cost from already-known pricing. Used by providers AFTER the router
 * has resolved pricing, so providers stay pure.
 */
export function computeCost(pricing: ModelPricing, promptTokens: number, completionTokens: number): number {
  return (promptTokens / 1_000_000) * pricing.inputPer1M + (completionTokens / 1_000_000) * pricing.outputPer1M;
}

/**
 * Legacy entry point used by the provider adapters. Performs a synchronous lookup
 * against the static fallback table — the providers themselves don't have DB access
 * so they can't do better. The router enriches the usage log row with the
 * authoritative DB-resolved cost after the provider returns. Returns 0 if the model
 * is unknown so the call still logs cleanly.
 */
export function computeCostUsd(model: string, promptTokens: number, completionTokens: number): number {
  const pricing = FALLBACK_PRICING[model] ?? UNKNOWN_MODEL;
  return computeCost(pricing, promptTokens, completionTokens);
}

/** @deprecated kept for backwards-compatibility — use FALLBACK_PRICING. */
export const MODEL_PRICING = FALLBACK_PRICING;
