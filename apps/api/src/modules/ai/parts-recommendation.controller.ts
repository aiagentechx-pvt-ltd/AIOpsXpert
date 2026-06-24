import { Body, Controller, Inject, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  MANUAL_EMBEDDING_REPOSITORY,
  ManualEmbeddingRepository,
  PartsRecommendationResult,
  SPARE_PART_USAGE_REPOSITORY,
  SparePartUsageRepository,
  TenantContext,
} from '@aiopsxpert/domain';
import { LlmRouter, PartsRecommendationEngine, type LlmGateway, type UsageHistoryGateway } from '@aiopsxpert/ai';
import { LLM_ROUTER } from './ai.tokens';

interface PartsRecommendationDto {
  assetId: string;
  woType: string;
  freeText?: string;
}

@ApiTags('AI')
@ApiBearerAuth('JWT')
@Controller('api/v1/ai')
export class PartsRecommendationController {
  private readonly engine: PartsRecommendationEngine;

  constructor(
    @Inject(LLM_ROUTER) llm: LlmRouter,
    @Inject(MANUAL_EMBEDDING_REPOSITORY) embeddings: ManualEmbeddingRepository,
    @Inject(SPARE_PART_USAGE_REPOSITORY) private readonly usageRepo: SparePartUsageRepository,
    private readonly tenantContext: TenantContext,
  ) {
    const gateway: LlmGateway = {
      complete: (args) => llm.complete(args),
      embed: (tenantId, featureKey, text) => llm.embed(tenantId, featureKey, text),
    };
    const history: UsageHistoryGateway = {
      topPartsForAssetCategory: async (tenantId, assetId, limit) => {
        // Aggregate the asset's own usage. A future iteration can widen this
        // to assets of the same category — that's a join we don't have a clean
        // repo method for today.
        const rows = await this.usageRepo.findByAsset(tenantId, assetId);
        const counts = new Map<string, { partId: string; partName: string; usageCount: number }>();
        for (const row of rows) {
          const key = row.sparePartId;
          const existing = counts.get(key);
          if (existing) {
            existing.usageCount += row.quantity;
          } else {
            counts.set(key, { partId: row.sparePartId, partName: row.sparePartId, usageCount: row.quantity });
          }
        }
        return Array.from(counts.values())
          .sort((a, b) => b.usageCount - a.usageCount)
          .slice(0, limit);
      },
    };
    this.engine = new PartsRecommendationEngine(gateway, embeddings, history);
  }

  @Post('parts-recommendation')
  async recommend(@Body() body: PartsRecommendationDto): Promise<PartsRecommendationResult> {
    return this.engine.recommend({
      tenantId: this.tenantContext.tenantId,
      assetId: body.assetId,
      woType: body.woType,
      freeText: body.freeText,
    });
  }
}
