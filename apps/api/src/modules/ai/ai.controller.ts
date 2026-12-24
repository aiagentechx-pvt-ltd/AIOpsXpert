import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AiFeatureKey,
  AiProviderName,
  ModelMaster,
  ProviderMaster,
  TenantAiFeatureRouting,
  TenantAiUsageLog,
  TenantContext,
} from '@aiopsxpert/domain';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { AiCredentialService } from './ai-credential.service';
import { AiCatalogService } from './ai-catalog.service';
import { AiUsageService } from './ai-usage.service';

interface CreateCredentialDto {
  provider: AiProviderName;
  accountLabel?: string;
  apiKey: string;
  endpointUrl?: string;
  organizationId?: string;
  isByok?: boolean;
  costCapMonthly?: number;
}

interface RotateCredentialDto {
  apiKey: string;
}

interface TestCredentialDto {
  modelId: string;
}

interface ReplaceRoutingDto {
  chain: Array<{
    priority: number;
    credentialId: string;
    modelId: string;
    maxTokens?: number;
    temperature?: number;
  }>;
}

/**
 * Settings endpoints for tenant admins to manage AI credentials, feature routing,
 * and view usage. Mounted under /settings/ai for clarity with the web UI.
 *
 * Provider keys and feature routing need `settings:manage`. Any signed-in user of the tenant may
 * read the providers, the models and the usage. The rule is set per route, so a new route that
 * touches keys or routing must carry it too.
 */
@ApiTags('AI Settings')
@ApiBearerAuth('JWT')
@Controller('settings/ai')
export class AiController {
  constructor(
    private readonly credentialService: AiCredentialService,
    private readonly catalogService: AiCatalogService,
    private readonly tenantContext: TenantContext,
    private readonly usageService: AiUsageService,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  // ── credentials ──────────────────────────────────────────────────────────

  @Get('credentials')
  @RequirePermissions('settings:manage')
  listCredentials() {
    return this.credentialService.listCredentials(this.tenantId);
  }

  @Post('credentials')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('settings:manage')
  createCredential(@Body() dto: CreateCredentialDto) {
    return this.credentialService.createCredential(this.tenantId, {
      provider: dto.provider,
      accountLabel: dto.accountLabel,
      plaintextApiKey: dto.apiKey,
      endpointUrl: dto.endpointUrl,
      organizationId: dto.organizationId,
      isByok: dto.isByok,
      costCapMonthly: dto.costCapMonthly,
    });
  }

  @Put('credentials/:id/rotate')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('settings:manage')
  async rotateCredential(@Param('id') id: string, @Body() dto: RotateCredentialDto) {
    await this.credentialService.rotateCredential(this.tenantId, id, dto.apiKey);
    return { rotated: true };
  }

  @Delete('credentials/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('settings:manage')
  async deleteCredential(@Param('id') id: string) {
    await this.credentialService.deleteCredential(this.tenantId, id);
    return { deleted: true };
  }

  @Post('credentials/:id/test')
  @RequirePermissions('settings:manage')
  testCredential(@Param('id') id: string, @Body() dto: TestCredentialDto) {
    return this.credentialService.testCredential(this.tenantId, id, dto.modelId);
  }

  // ── routing ──────────────────────────────────────────────────────────────

  @Get('routing')
  @RequirePermissions('settings:manage')
  listRouting(): Promise<TenantAiFeatureRouting[]> {
    return this.credentialService.listRouting(this.tenantId);
  }

  @Put('routing/:featureKey')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('settings:manage')
  async replaceRouting(
    @Param('featureKey') featureKey: AiFeatureKey,
    @Body() dto: ReplaceRoutingDto,
  ) {
    await this.credentialService.replaceRoutingChain(this.tenantId, featureKey, dto.chain);
    return { ok: true };
  }

  // ── catalog ──────────────────────────────────────────────────────────────

  @Get('providers')
  listProviders(): Promise<ProviderMaster[]> {
    return this.catalogService.listProviders();
  }

  @Get('providers/:id/models')
  listModelsForProvider(@Param('id') providerId: AiProviderName): Promise<ModelMaster[]> {
    return this.catalogService.listModelsForProvider(providerId);
  }

  @Get('models')
  listAllModels(): Promise<ModelMaster[]> {
    return this.catalogService.listAllModels();
  }

  @Get('models/recommended/:featureKey')
  recommendedForFeature(@Param('featureKey') featureKey: AiFeatureKey): Promise<ModelMaster[]> {
    return this.catalogService.recommendedForFeature(featureKey);
  }

  // ── usage ────────────────────────────────────────────────────────────────

  @Get('usage')
  async usage(@Query('limit') limit?: string): Promise<{ entries: TenantAiUsageLog[] }> {
    const cap = Math.min(Number(limit ?? 100), 500);
    const entries = await this.usageService.getRecentUsage(this.tenantId, cap);
    return { entries };
  }
}
