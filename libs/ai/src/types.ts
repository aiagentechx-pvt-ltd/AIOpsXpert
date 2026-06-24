/**
 * Public types for the LLM provider abstraction.
 *
 * The provider interface is intentionally narrow — chat completion, embeddings, and
 * capability flags. Everything tenant-specific (which provider, which credential, cost
 * caps, fallback chain) lives in the router layer above the provider, NOT in the
 * provider implementations themselves. That way switching providers can never bypass
 * the safeguards.
 */

import type { AiProviderName, AiFeatureKey } from '@aiopsxpert/domain';

export type LlmRole = 'system' | 'user' | 'assistant';

export interface LlmMessage {
  role: LlmRole;
  content: string;
}

export interface LlmRequest {
  messages: LlmMessage[];
  model: string;
  maxTokens?: number;
  temperature?: number;
  stop?: string[];
  /** Optional JSON schema or tool spec — providers that support tool use will receive this. */
  tools?: unknown;
}

export interface LlmUsage {
  promptTokens: number;
  completionTokens: number;
  /** Whole-call cost in USD computed from provider-specific per-token rates. */
  costUsd: number;
}

export interface LlmResponse {
  text: string;
  finishReason: 'stop' | 'length' | 'tool_call' | 'content_filter' | 'unknown';
  usage: LlmUsage;
  latencyMs: number;
  raw?: unknown;
}

export interface ProviderInvokeContext {
  apiKey: string;
  endpointUrl?: string;
  organizationId?: string;
}

export interface LlmProvider {
  readonly name: AiProviderName;
  readonly supportsStreaming: boolean;
  readonly supportsTools: boolean;
  readonly supportsEmbeddings: boolean;

  complete(request: LlmRequest, ctx: ProviderInvokeContext): Promise<LlmResponse>;
  embed(text: string, model: string, ctx: ProviderInvokeContext): Promise<number[]>;
}

/**
 * Thrown by providers when the upstream API rejects the call. The `retryable` flag
 * tells the router whether to walk the fallback chain or fail fast.
 */
export class LlmProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: AiProviderName,
    public readonly status: number,
    public readonly retryable: boolean,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'LlmProviderError';
  }
}

/**
 * Per-model pricing in USD per 1M tokens. Used by providers to populate `usage.costUsd`
 * without each provider having to bake in its own pricing table. Keeping pricing here
 * (not in the provider) makes it easy to update without redeploying.
 */
export interface ModelPricing {
  inputPer1M: number;
  outputPer1M: number;
}

export type FeatureKey = AiFeatureKey;
