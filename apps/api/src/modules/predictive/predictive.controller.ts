import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TrendAnalysisService } from './trend-analysis.service';
import { RootCauseClassifierService } from './root-cause-classifier.service';
import { ProcedureRecommendationService } from './procedure-recommendation.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantContext } from '@aiopsxpert/domain';

@ApiTags('Predictive')
@ApiBearerAuth('JWT')
@Controller('api/v1/predictive')
export class PredictiveController {
  constructor(
    private readonly predictiveService: TrendAnalysisService,
    private readonly rootCauseClassifier: RootCauseClassifierService,
    private readonly procedureRecommendation: ProcedureRecommendationService,
  ) {}

  @Get('assets/:assetId/risk')
  async getAssetRisk(@Param('assetId') assetId: string, @CurrentTenant() tenantContext: TenantContext) {
    const tenantId = tenantContext.tenantId;
    return await this.predictiveService.analyzeAsset(tenantId, assetId);
  }

  @Get('root-cause')
  classifyRootCause(
    @Query('readingType') readingType: string,
    @Query('score') score: string,
    @Query('assetType') assetType?: string,
  ) {
    return this.rootCauseClassifier.classify(readingType, parseFloat(score ?? '3'), assetType);
  }

  @Get('assets/:assetId/procedure-recommendations')
  async getProcedureRecommendations(
    @Param('assetId') assetId: string,
    @Query('readingType') readingType: string,
    @CurrentTenant() tenantContext: TenantContext,
  ) {
    return this.procedureRecommendation.recommendForAnomaly(tenantContext.tenantId, assetId, readingType ?? 'general');
  }
}
