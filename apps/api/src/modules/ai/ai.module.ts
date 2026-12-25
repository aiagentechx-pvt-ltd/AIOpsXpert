/**
 * AI module — wires the multi-provider LLM router into NestJS DI.
 *
 * What's bound here:
 *   - LlmProviderRegistry      pre-registered with the 7 built-in adapters.
 *   - KmsClient                EnvKmsClient for pilot; swap to AwsKmsClient or
 *                              HashicorpVaultKmsClient before SOC 2 audit (month 7).
 *   - LlmRouter                composed from the registry, KMS, and the three
 *                              database repos.
 *   - AiController             REST API for credentials, routing, usage, and the
 *                              "Test credential" call.
 *
 * The router is exported so feature modules (WO drafting, parts recommendation,
 * summaries, anomaly explanation) can inject it directly without going through HTTP.
 *
 * The router reads each tenant's data encryption key (DEK) from tenant_dek_registry. Only saving a
 * credential creates one. See ADR-0009.
 */

import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import {
  AzureOpenAiProvider,
  ClaudeProvider,
  EnvKmsClient,
  GeminiProvider,
  LlmProviderRegistry,
  LlmRouter,
  MistralProvider,
  OpenAiCompatibleProvider,
  OpenAiProvider,
  QwenProvider,
} from '@aiopsxpert/ai';
import {
  ASSET_REPOSITORY,
  MANUAL_EMBEDDING_REPOSITORY,
  MODEL_MASTER_REPOSITORY,
  PROVIDER_MASTER_REPOSITORY,
  SPARE_PART_REPOSITORY,
  SPARE_PART_USAGE_REPOSITORY,
  TENANT_AI_CREDENTIAL_REPOSITORY,
  TENANT_AI_ROUTING_REPOSITORY,
  TENANT_AI_USAGE_LOG_REPOSITORY,
  TENANT_DEK_REPOSITORY,
  TenantAiCredentialRepository,
  TenantAiRoutingRepository,
  TenantAiUsageLogRepository,
  TenantContext,
} from '@aiopsxpert/domain';
import {
  AppDataSource,
  ManualEmbeddingEntity,
  ModelMasterEntity,
  ProviderMasterEntity,
  TenantAiCredentialEntity,
  TenantAiFeatureRoutingEntity,
  TenantAiUsageLogEntity,
  TenantDekEntity,
  TypeOrmAssetRepository,
  TypeOrmManualEmbeddingRepository,
  TypeOrmModelMasterRepository,
  TypeOrmProviderMasterRepository,
  TypeOrmSparePartRepository,
  TypeOrmSparePartUsageRepository,
  TypeOrmTenantAiCredentialRepository,
  TypeOrmTenantAiRoutingRepository,
  TypeOrmTenantAiUsageLogRepository,
  TypeOrmTenantDekRepository,
  AssetEntity,
  SparePartEntity,
  SparePartUsageEntity,
} from '@aiopsxpert/database';
import { AiController } from './ai.controller';
import { AiDraftController } from './ai-draft.controller';
import { AiDraftService } from './ai-draft.service';
import { PartsRecommendationController } from './parts-recommendation.controller';
import { AiCredentialService } from './ai-credential.service';
import { AiCatalogService } from './ai-catalog.service';
import { AiUsageService } from './ai-usage.service';
import { KMS_CLIENT, LLM_PROVIDER_REGISTRY, LLM_ROUTER } from './ai.tokens';

export { KMS_CLIENT, LLM_PROVIDER_REGISTRY, LLM_ROUTER };

@Module({
  controllers: [AiController, AiDraftController, PartsRecommendationController],
  providers: [
    AiCredentialService,
    AiCatalogService,
    AiDraftService,
    AiUsageService,
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
    {
      provide: MANUAL_EMBEDDING_REPOSITORY,
      useFactory: () => new TypeOrmManualEmbeddingRepository(AppDataSource.getRepository(ManualEmbeddingEntity)),
    },
    {
      provide: ASSET_REPOSITORY,
      useFactory: () => new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity)),
    },
    {
      provide: SPARE_PART_REPOSITORY,
      useFactory: () => new TypeOrmSparePartRepository(AppDataSource.getRepository(SparePartEntity)),
    },
    {
      provide: SPARE_PART_USAGE_REPOSITORY,
      useFactory: () => new TypeOrmSparePartUsageRepository(AppDataSource.getRepository(SparePartUsageEntity)),
    },
    {
      provide: TENANT_AI_CREDENTIAL_REPOSITORY,
      useFactory: () => new TypeOrmTenantAiCredentialRepository(AppDataSource.getRepository(TenantAiCredentialEntity)),
    },
    {
      provide: TENANT_AI_ROUTING_REPOSITORY,
      useFactory: () => new TypeOrmTenantAiRoutingRepository(
        AppDataSource.getRepository(TenantAiFeatureRoutingEntity),
        AppDataSource,
      ),
    },
    {
      provide: TENANT_AI_USAGE_LOG_REPOSITORY,
      useFactory: () => new TypeOrmTenantAiUsageLogRepository(AppDataSource.getRepository(TenantAiUsageLogEntity)),
    },
    {
      provide: TENANT_DEK_REPOSITORY,
      useFactory: () => new TypeOrmTenantDekRepository(AppDataSource.getRepository(TenantDekEntity)),
    },
    {
      provide: PROVIDER_MASTER_REPOSITORY,
      useFactory: () => new TypeOrmProviderMasterRepository(AppDataSource.getRepository(ProviderMasterEntity)),
    },
    {
      provide: MODEL_MASTER_REPOSITORY,
      useFactory: () => new TypeOrmModelMasterRepository(AppDataSource.getRepository(ModelMasterEntity)),
    },
    {
      provide: LLM_PROVIDER_REGISTRY,
      useFactory: () => {
        const registry = new LlmProviderRegistry();
        registry.register(new ClaudeProvider());
        registry.register(new OpenAiProvider());
        registry.register(new GeminiProvider());
        registry.register(new QwenProvider());
        registry.register(new MistralProvider());
        registry.register(new OpenAiCompatibleProvider());
        registry.register(new AzureOpenAiProvider());
        return registry;
      },
    },
    {
      provide: KMS_CLIENT,
      useFactory: () => {
        // Pilot: AES key from env. Production: replace with AwsKmsClient.
        return EnvKmsClient.fromEnvironment();
      },
    },
    {
      provide: LLM_ROUTER,
      useFactory: (
        registry: LlmProviderRegistry,
        kms: EnvKmsClient,
        credentialRepo: TenantAiCredentialRepository,
        routingRepo: TenantAiRoutingRepository,
        usageLogRepo: TenantAiUsageLogRepository,
        credentialService: AiCredentialService,
        catalogService: AiCatalogService,
      ) => {
        return new LlmRouter(
          registry,
          credentialRepo,
          routingRepo,
          usageLogRepo,
          kms,
          // DEK resolver — delegates to the credential service which owns tenant DEK lifecycle.
          (tenantId: string) => credentialService.loadWrappedDek(tenantId),
          // PricingResolver — DB-first via model_master with cached lookups, falls back
          // to the static map for uncatalogued models.
          catalogService,
        );
      },
      inject: [
        LLM_PROVIDER_REGISTRY,
        KMS_CLIENT,
        TENANT_AI_CREDENTIAL_REPOSITORY,
        TENANT_AI_ROUTING_REPOSITORY,
        TENANT_AI_USAGE_LOG_REPOSITORY,
        AiCredentialService,
        AiCatalogService,
      ],
    },
  ],
  exports: [
    LLM_ROUTER,
    LLM_PROVIDER_REGISTRY,
    KMS_CLIENT,
    AiCredentialService,
    AiCatalogService,
    TENANT_AI_CREDENTIAL_REPOSITORY,
    TENANT_AI_ROUTING_REPOSITORY,
    TENANT_AI_USAGE_LOG_REPOSITORY,
    PROVIDER_MASTER_REPOSITORY,
    MODEL_MASTER_REPOSITORY,
  ],
})
export class AiModule {}
