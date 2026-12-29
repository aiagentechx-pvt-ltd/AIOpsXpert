/**
 * LlmRouter — turns (tenantId, featureKey, prompt) into an LLM response.
 *
 * Responsibilities:
 *   1. Look up the per-tenant routing chain for the requested feature, ordered ascending
 *      by priority (1 = primary, 2 = first fallback, ...).
 *   2. For each step in the chain:
 *        - Skip if the credential is at or above its monthly cost cap.
 *        - Decrypt the credential's API key just-in-time via the envelope cipher.
 *        - Redact PII from prompts before invoking the provider.
 *        - Call the provider.
 *        - Log the call to tenant_ai_usage_log (success or failure).
 *      Stop at the first success. On a retryable failure or an unreadable key, continue to the next step.
 *   3. If the chain is exhausted, throw — the caller decides whether to surface
 *      a user-friendly error or downgrade silently.
 *
 * What the router does NOT do:
 *   - Streaming. Add later behind a separate `stream()` method.
 *   - Caching responses. That belongs in the feature service (e.g., the WO summary
 *     service can decide its own TTL).
 *   - Prompt construction. Features build their own messages.
 *
 * Auditability: every call appends to `tenant_ai_usage_log` with status. A failed
 * primary + successful secondary yields two rows — one per attempt.
 */

import type {
  AiFeatureKey,
  AiProviderName,
  TenantAiCredential,
  TenantAiFeatureRouting,
  TenantAiCredentialRepository,
  TenantAiRoutingRepository,
  TenantAiUsageLogRepository,
} from '@aiopsxpert/domain';
import {
  AiAllProvidersExhaustedError,
  AiAirGappedError,
  AiCredentialUnreadableError,
  AiRoutingNotConfiguredError,
} from '@aiopsxpert/domain';
import type { LlmProviderRegistry } from './provider-registry';
import type { KmsClient } from './encryption';
import { openCipher } from './encryption';
import { redact, restore } from './pii-redaction';
import { LlmProviderError } from './types';
import type { LlmRequest, LlmResponse } from './types';
import type { PricingResolver } from './pricing';
import { FallbackPricingResolver, computeCost } from './pricing';

export interface LlmRouterOptions {
  /** Apply PII redaction before calling the provider. Defaults to true. */
  redactPii?: boolean;
  /** Restore tokens in the response. Default false — opt in per feature. */
  restoreTokens?: boolean;
  /** Five required observability trace fields (from TenantContext / request headers). */
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  userId?: string;
  /**
   * When true, the call is blocked and AiAirGappedError is thrown.
   * Callers should populate this from TenantConfig.airGappedMode when SOVEREIGN_AI
   * capability is active.
   */
  airGapped?: boolean;
}

export interface RoutedRequest {
  tenantId: string;
  featureKey: AiFeatureKey;
  request: LlmRequest;
  options?: LlmRouterOptions;
}

export class LlmRouter {
  constructor(
    private readonly registry: LlmProviderRegistry,
    private readonly credentialRepo: TenantAiCredentialRepository,
    private readonly routingRepo: TenantAiRoutingRepository,
    private readonly usageLogRepo: TenantAiUsageLogRepository,
    private readonly kms: KmsClient,
    /** The tenant's wrapped data encryption key, or null when none is stored. */
    private readonly tenantDekResolver: (tenantId: string) => Promise<Buffer | null>,
    private readonly pricingResolver: PricingResolver = new FallbackPricingResolver(),
  ) {}

  /**
   * Recompute cost using the authoritative DB pricing (model_master). The provider
   * already populated `response.usage.costUsd` using the synchronous fallback table —
   * we overwrite it here so the persisted audit row reflects current catalog pricing,
   * which is the version operators rely on for billing reconciliation.
   */
  private async resolveCost(modelId: string, promptTokens: number, completionTokens: number): Promise<number> {
    const pricing = await this.pricingResolver.resolve(modelId);
    return computeCost(pricing, promptTokens, completionTokens);
  }

  async complete(input: RoutedRequest): Promise<LlmResponse> {
    const { tenantId, featureKey, request, options } = input;

    if (options?.airGapped) {
      throw new AiAirGappedError(tenantId);
    }

    const chain = await this.routingRepo.loadChain(tenantId, featureKey);
    if (chain.length === 0) {
      throw new AiRoutingNotConfiguredError(tenantId, featureKey);
    }

    const redactPii = options?.redactPii ?? true;
    const { redactedRequest, tokens } = redactPii ? this.redactRequest(request) : { redactedRequest: request, tokens: undefined };

    let lastError: unknown;

    for (const step of chain) {
      const credential = await this.credentialRepo.findById(tenantId, step.credentialId);
      if (!credential || !credential.isActive) {
        await this.logAttempt(tenantId, step, credential, 'error', undefined, undefined, options);
        lastError = new Error(`Credential ${step.credentialId} missing or inactive`);
        continue;
      }

      if (credential.costCapMonthly !== undefined && credential.costCapMonthly !== null) {
        const spent = await this.usageLogRepo.monthToDateCost(tenantId, credential.id);
        if (spent >= credential.costCapMonthly) {
          await this.logAttempt(tenantId, step, credential, 'cost_capped', undefined, undefined, options);
          continue; // fall through to next priority
        }
      }

      try {
        const provider = this.registry.get(credential.provider);
        const apiKey = await this.decryptApiKey(tenantId, credential);
        const stepRequest: LlmRequest = {
          ...redactedRequest,
          model: step.modelId,
          maxTokens: step.maxTokens ?? redactedRequest.maxTokens,
          temperature: step.temperature ?? redactedRequest.temperature,
        };

        const response = await withSafeErrors(credential.provider, () =>
          provider.complete(stepRequest, {
            apiKey,
            endpointUrl: credential.endpointUrl,
            organizationId: credential.organizationId,
          }),
        );

        // Override the provider's fallback-priced cost with the authoritative
        // model_master cost before logging. Provider response keeps fallback price
        // for backwards compat with callers that don't await DB lookups.
        const authoritativeCost = await this.resolveCost(
          step.modelId,
          response.usage.promptTokens,
          response.usage.completionTokens,
        );

        await this.logAttempt(
          tenantId,
          step,
          credential,
          'success',
          response.usage.promptTokens,
          response.usage.completionTokens,
          options,
          authoritativeCost,
          response.latencyMs,
        );

        if (tokens && options?.restoreTokens) {
          return { ...response, text: restore(response.text, tokens) };
        }
        return response;
      } catch (err) {
        const status = err instanceof LlmProviderError ? err.status : 0;
        const usageStatus = status === 429 ? 'rate_limited' : 'error';
        await this.logAttempt(tenantId, step, credential, usageStatus, undefined, undefined, options);
        lastError = err;
        if (!canNextStepHelp(err)) throw err;
      }
    }

    // Every step failed.
    if (lastError) throw lastError;
    throw new AiAllProvidersExhaustedError(featureKey);
  }

  /**
   * Embed a single text string for similarity / retrieval. Uses the first routing
   * step that points at a provider with `supportsEmbeddings`. Cost-capped + logged
   * the same way as completions.
   */
  async embed(tenantId: string, featureKey: AiFeatureKey, text: string): Promise<number[]> {
    const chain = await this.routingRepo.loadChain(tenantId, featureKey);
    if (chain.length === 0) {
      throw new AiRoutingNotConfiguredError(tenantId, featureKey);
    }

    // Set only while the last failed step had an unreadable key: as in `complete`, the last failure decides.
    let unreadableKeyError: AiCredentialUnreadableError | undefined;

    for (const step of chain) {
      const credential = await this.credentialRepo.findById(tenantId, step.credentialId);
      if (!credential || !credential.isActive) {
        unreadableKeyError = undefined;
        continue;
      }
      const provider = this.registry.get(credential.provider);
      if (!provider.supportsEmbeddings) continue;

      try {
        const apiKey = await this.decryptApiKey(tenantId, credential);
        const vector = await withSafeErrors(credential.provider, () =>
          provider.embed(text, step.modelId, {
            apiKey,
            endpointUrl: credential.endpointUrl,
            organizationId: credential.organizationId,
          }),
        );
        // Embedding cost is input-only by convention; log it.
        await this.logAttempt(tenantId, step, credential, 'success', text.length / 4, 0);
        return vector;
      } catch (err) {
        await this.logAttempt(tenantId, step, credential, 'error');
        if (!canNextStepHelp(err)) throw err;
        unreadableKeyError = err instanceof AiCredentialUnreadableError ? err : undefined;
      }
    }

    throw unreadableKeyError ?? new Error(`No embedding-capable provider available for ${featureKey}`);
  }

  // ─── private ──────────────────────────────────────────────────────────────

  private redactRequest(req: LlmRequest): { redactedRequest: LlmRequest; tokens: Map<string, string> } {
    const tokens = new Map<string, string>();
    const messages = req.messages.map((m) => {
      const result = redact(m.content);
      for (const [k, v] of result.tokens) tokens.set(k, v);
      return { ...m, content: result.redacted };
    });
    return { redactedRequest: { ...req, messages }, tokens };
  }

  private async decryptApiKey(tenantId: string, credential: TenantAiCredential): Promise<string> {
    const wrappedDek = await this.tenantDekResolver(tenantId);
    if (!wrappedDek) throw new AiCredentialUnreadableError(credential.provider);

    // Outside the try: when the master key fails, entering the provider key again would not help.
    const cipher = await openCipher(this.kms, wrappedDek);
    try {
      return cipher.decryptToString(credential.apiKeyCiphertext);
    } catch {
      // The error of the cipher says nothing that helps, so it is left out on purpose.
      throw new AiCredentialUnreadableError(credential.provider);
    }
  }

  private async logAttempt(
    tenantId: string,
    step: TenantAiFeatureRouting,
    credential: TenantAiCredential | null,
    status: 'success' | 'rate_limited' | 'cost_capped' | 'error',
    promptTokens?: number,
    completionTokens?: number,
    options?: LlmRouterOptions,
    costUsd?: number,
    latencyMs?: number,
  ): Promise<void> {
    try {
      await this.usageLogRepo.append({
        tenantId,
        credentialId: credential?.id ?? step.credentialId,
        featureKey: step.featureKey,
        modelId: step.modelId,
        promptTokens,
        completionTokens,
        costUsd,
        latencyMs,
        status,
        requestId: options?.requestId,
        correlationId: options?.correlationId,
        traceId: options?.traceId,
        userId: options?.userId,
        createdAt: new Date(),
      });
    } catch {
      // Never let a logging failure mask the actual LLM error / success.
    }
  }
}

/** Another step has its own key and provider. After any other failure the call stops. */
function canNextStepHelp(error: unknown): boolean {
  return error instanceof AiCredentialUnreadableError || (error instanceof LlmProviderError && error.retryable);
}

/** The status of a failure that came without an HTTP answer. */
const NO_HTTP_STATUS = 0;

/**
 * Runs the call to a provider. When it fails, the error holds only our own text.
 * Wrap only that call: an error of the database or of reading the key must stay as it is.
 */
async function withSafeErrors<T>(provider: AiProviderName, callProvider: () => Promise<T>): Promise<T> {
  try {
    return await callProvider();
  } catch (error) {
    throw toSafeProviderError(provider, error);
  }
}

/**
 * Keeps only `status` and `retryable`. Never pass on the provider's text, also not as `cause`:
 * it can hold secrets, and no filter catches every form of one.
 */
function toSafeProviderError(provider: AiProviderName, error: unknown): LlmProviderError {
  const { status, retryable } = error instanceof LlmProviderError ? error : { status: NO_HTTP_STATUS, retryable: false };
  const statusText = status === NO_HTTP_STATUS ? '' : ` with status ${status}`;
  return new LlmProviderError(`The call to ${provider} failed${statusText}.`, provider, status, retryable);
}
