/**
 * Read-through cached access to provider_master + model_master.
 *
 * Doubles as the DB-backed PricingResolver consumed by the LlmRouter — when the
 * router needs to price a usage row, this service answers from the in-process
 * cache (TTL 5 min). On a cache miss the model_master row is fetched once.
 *
 * Cache TTL is short enough that price updates land within a few minutes of the
 * `model_master` row changing; long enough that high-throughput tenants don't
 * thrash the DB on every LLM call.
 */

import { Inject, Injectable } from '@nestjs/common';
import {
  AiFeatureKey,
  AiProviderName,
  MODEL_MASTER_REPOSITORY,
  ModelMaster,
  ModelMasterRepository,
  PROVIDER_MASTER_REPOSITORY,
  ProviderMaster,
  ProviderMasterRepository,
} from '@aiopsxpert/domain';
import type { ModelPricing, PricingResolver } from '@aiopsxpert/ai';
import { FALLBACK_PRICING } from '@aiopsxpert/ai';

const PROVIDER_CACHE_TTL_MS = 5 * 60 * 1000;
const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;

interface ProviderCache {
  providers: ProviderMaster[];
  expiresAt: number;
}

interface ModelCache {
  models: ModelMaster[];
  expiresAt: number;
}

@Injectable()
export class AiCatalogService implements PricingResolver {
  private providerCache: ProviderCache | null = null;
  private modelsByProvider = new Map<AiProviderName, ModelCache>();
  private allModelsCache: ModelCache | null = null;
  private modelByIdCache = new Map<string, { model: ModelMaster | null; expiresAt: number }>();

  constructor(
    @Inject(PROVIDER_MASTER_REPOSITORY) private readonly providerRepo: ProviderMasterRepository,
    @Inject(MODEL_MASTER_REPOSITORY) private readonly modelRepo: ModelMasterRepository,
  ) {}

  async listProviders(): Promise<ProviderMaster[]> {
    const now = Date.now();
    if (this.providerCache && this.providerCache.expiresAt > now) {
      return this.providerCache.providers;
    }
    const providers = await this.providerRepo.list(false);
    this.providerCache = { providers, expiresAt: now + PROVIDER_CACHE_TTL_MS };
    return providers;
  }

  async listModelsForProvider(providerId: AiProviderName): Promise<ModelMaster[]> {
    const now = Date.now();
    const cached = this.modelsByProvider.get(providerId);
    if (cached && cached.expiresAt > now) return cached.models;
    const models = await this.modelRepo.listByProvider(providerId, false);
    this.modelsByProvider.set(providerId, { models, expiresAt: now + MODEL_CACHE_TTL_MS });
    return models;
  }

  async listAllModels(): Promise<ModelMaster[]> {
    const now = Date.now();
    if (this.allModelsCache && this.allModelsCache.expiresAt > now) {
      return this.allModelsCache.models;
    }
    const models = await this.modelRepo.listAll(false);
    this.allModelsCache = { models, expiresAt: now + MODEL_CACHE_TTL_MS };
    return models;
  }

  async recommendedForFeature(featureKey: AiFeatureKey): Promise<ModelMaster[]> {
    return this.modelRepo.recommendedForFeature(featureKey);
  }

  async findModel(modelId: string): Promise<ModelMaster | null> {
    const now = Date.now();
    const cached = this.modelByIdCache.get(modelId);
    if (cached && cached.expiresAt > now) return cached.model;
    const model = await this.modelRepo.findById(modelId);
    this.modelByIdCache.set(modelId, { model, expiresAt: now + MODEL_CACHE_TTL_MS });
    return model;
  }

  /**
   * Implements `PricingResolver` so the LlmRouter can call us directly. DB price
   * wins; falls back to the static table for models the operator hasn't catalogued.
   * If both miss, returns zero rates so the call still logs cleanly.
   */
  async resolve(modelId: string): Promise<ModelPricing> {
    const model = await this.findModel(modelId);
    if (model) {
      return { inputPer1M: model.inputPer1mUsd, outputPer1M: model.outputPer1mUsd };
    }
    return FALLBACK_PRICING[modelId] ?? { inputPer1M: 0, outputPer1M: 0 };
  }

  /**
   * Drop all caches. Call this when a migration adds new model_master rows in the
   * same process, or on receipt of an `ai.catalog.changed` event broadcast across
   * the API fleet.
   */
  invalidate(): void {
    this.providerCache = null;
    this.modelsByProvider.clear();
    this.allModelsCache = null;
    this.modelByIdCache.clear();
  }
}
