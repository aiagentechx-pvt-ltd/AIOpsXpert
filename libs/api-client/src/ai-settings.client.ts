import { BaseApiClient } from './base.client';

export type AiProviderName = 'claude' | 'openai' | 'gemini' | 'qwen' | 'mistral' | 'azure-openai' | 'self-hosted';

export type AiFeatureKey = 'wo_drafting' | 'parts_recommendation' | 'summary' | 'anomaly_explanation' | 'embedding';

export type AiUsageStatus = 'success' | 'rate_limited' | 'cost_capped' | 'error';

export interface AiCredentialSummary {
  id: string;
  tenantId: string;
  provider: AiProviderName;
  accountLabel?: string;
  endpointUrl?: string;
  organizationId?: string;
  isByok: boolean;
  isActive: boolean;
  costCapMonthly?: number;
  createdAt: string;
  updatedAt: string;
  rotatedAt?: string;
  keyMasked: string;
}

export interface AiRoutingStep {
  tenantId: string;
  featureKey: AiFeatureKey;
  priority: number;
  credentialId: string;
  modelId: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AiUsageEntry {
  id: number;
  tenantId: string;
  credentialId: string;
  featureKey: AiFeatureKey;
  modelId: string;
  promptTokens?: number;
  completionTokens?: number;
  costUsd?: number;
  latencyMs?: number;
  status: AiUsageStatus;
  requestId?: string;
  createdAt: string;
}

export interface CreateAiCredentialInput {
  provider: AiProviderName;
  accountLabel?: string;
  apiKey: string;
  endpointUrl?: string;
  organizationId?: string;
  isByok?: boolean;
  costCapMonthly?: number;
}

export interface TestCredentialResult {
  ok: boolean;
  latencyMs?: number;
  costUsd?: number;
  error?: string;
}

// ─── Catalog (master data) ──────────────────────────────────────────────────

export interface ProviderMasterEntry {
  id: AiProviderName;
  displayName: string;
  adapterClass: string;
  defaultEndpoint?: string;
  supportsStreaming: boolean;
  supportsTools: boolean;
  supportsEmbeddings: boolean;
  requiresEndpoint: boolean;
  docUrl?: string;
  logoUrl?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ModelMasterEntry {
  id: string;
  providerId: AiProviderName;
  displayName: string;
  inputPer1mUsd: number;
  outputPer1mUsd: number;
  contextWindow?: number;
  modality: 'chat' | 'embedding';
  recommendedFeatures: AiFeatureKey[];
  defaultMaxTokens?: number;
  defaultTemperature?: number;
  deprecatedAt?: string;
  sortOrder: number;
  isActive: boolean;
}

/**
 * Not `BaseResponse`, whose `data` is optional: a failed request throws in the base client, so `data` is always here.
 * Only an answer without a body (204) has none.
 */
interface SuccessEnvelope<T> {
  data: T;
}

async function dataOf<T>(request: Promise<SuccessEnvelope<T>>): Promise<T> {
  const answer = await request;
  return answer.data;
}

export class AiSettingsClient extends BaseApiClient {
  public static readonly BASE_PATH = 'settings/ai';
  public static readonly ROUTES = {
    CREDENTIALS: 'credentials',
    CREDENTIAL_ROTATE: 'credentials/:id/rotate',
    CREDENTIAL_DELETE: 'credentials/:id',
    CREDENTIAL_TEST: 'credentials/:id/test',
    ROUTING: 'routing',
    ROUTING_FEATURE: 'routing/:featureKey',
    USAGE: 'usage',
    PROVIDERS: 'providers',
    MODELS_PROVIDER: 'providers/:providerId/models',
    MODELS: 'models',
    MODELS_RECOMMENDED: 'models/recommended/:featureKey',
  } as const;

  // ── credentials ─────────────────────────────────────────────────────────
  listCredentials(): Promise<AiCredentialSummary[]> {
    return dataOf(this.get(`/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.CREDENTIALS}`));
  }

  createCredential(input: CreateAiCredentialInput): Promise<{ id: string }> {
    return dataOf(this.post(`/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.CREDENTIALS}`, input));
  }

  rotateCredential(id: string, apiKey: string): Promise<{ rotated: boolean }> {
    return dataOf(
      this.put(
        `/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.CREDENTIAL_ROTATE.replace(':id', encodeURIComponent(id))}`,
        { apiKey },
      ),
    );
  }

  deleteCredential(id: string): Promise<void> {
    return this.delete(
      `/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.CREDENTIAL_DELETE.replace(':id', encodeURIComponent(id))}`,
    );
  }

  testCredential(id: string, modelId: string): Promise<TestCredentialResult> {
    return dataOf(
      this.post(
        `/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.CREDENTIAL_TEST.replace(':id', encodeURIComponent(id))}`,
        { modelId },
      ),
    );
  }

  // ── routing ─────────────────────────────────────────────────────────────
  listRouting(): Promise<AiRoutingStep[]> {
    return dataOf(this.get(`/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.ROUTING}`));
  }

  replaceRouting(
    featureKey: AiFeatureKey,
    chain: Array<{
      priority: number;
      credentialId: string;
      modelId: string;
      maxTokens?: number;
      temperature?: number;
    }>,
  ): Promise<{ ok: boolean }> {
    return dataOf(
      this.put(
        `/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.ROUTING_FEATURE.replace(':featureKey', encodeURIComponent(featureKey))}`,
        { chain },
      ),
    );
  }

  // ── usage ───────────────────────────────────────────────────────────────
  listUsage(limit = 100): Promise<{ entries: AiUsageEntry[] }> {
    return dataOf(
      this.get(`/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.USAGE}`, { params: { limit: String(limit) } }),
    );
  }

  // ── catalog (master data) ──────────────────────────────────────────────
  listProviders(): Promise<ProviderMasterEntry[]> {
    return dataOf(this.get(`/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.PROVIDERS}`));
  }

  listModelsForProvider(providerId: AiProviderName): Promise<ModelMasterEntry[]> {
    return dataOf(
      this.get(
        `/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.MODELS_PROVIDER.replace(':providerId', encodeURIComponent(providerId))}`,
      ),
    );
  }

  listAllModels(): Promise<ModelMasterEntry[]> {
    return dataOf(this.get(`/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.MODELS}`));
  }

  listRecommendedModels(featureKey: AiFeatureKey): Promise<ModelMasterEntry[]> {
    return dataOf(
      this.get(
        `/${AiSettingsClient.BASE_PATH}/${AiSettingsClient.ROUTES.MODELS_RECOMMENDED.replace(':featureKey', encodeURIComponent(featureKey))}`,
      ),
    );
  }
}
