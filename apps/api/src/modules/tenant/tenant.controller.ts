import { Controller, Post, Get, Patch, Body, Param, Query } from '@nestjs/common';
import { TenantOnboardingService } from './tenant-onboarding.service';
import { TenantSampleDataService } from './tenant-sample-data.service';
import { TenantOnboardingProgressService } from './tenant-onboarding-progress.service';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { TenantContext } from '@aiopsxpert/domain';

@Controller('tenants')
export class TenantController {
  constructor(
    private readonly onboardingService: TenantOnboardingService,
    private readonly sampleDataService: TenantSampleDataService,
    private readonly progressService: TenantOnboardingProgressService,
    private readonly tenantContext: TenantContext,
  ) {}

  @Post(':id/onboard')
  @RequirePermissions('admin:manage')
  async onboardTenant(
    @Param('id') id: string,
    @Body('industry') industry: 'PHARMA' | 'AUTOMOTIVE' | 'GENERAL',
  ) {
    await this.onboardingService.seedTenant(id, industry);
    return { success: true, message: `Tenant ${id} onboarded with ${industry} templates` };
  }

  /**
   * Seeds a realistic but clearly labelled (isSampleData=true) dataset so
   * new users can explore the product without manually creating records.
   */
  @Post('current/seed-sample-data')
  async seedSampleData(
    @Body('industry') industry: 'PHARMA' | 'AUTOMOTIVE' | 'GENERAL' = 'GENERAL',
  ) {
    const result = await this.sampleDataService.seedSampleData(industry);
    return { success: true, ...result };
  }

  // ─── Onboarding wizard progress ──────────────────────────────────────────

  @Get('current/onboarding-progress')
  async getProgress(@Query('userId') userId: string) {
    return this.progressService.getProgress(userId ?? this.tenantContext.tenantId);
  }

  @Patch('current/onboarding-progress/step')
  async markStep(
    @Body('userId') userId: string,
    @Body('step') step: string,
  ) {
    return this.progressService.markStep(
      userId ?? this.tenantContext.tenantId,
      step as any,
    );
  }

  @Post('current/onboarding-progress/skip')
  async skipOnboarding(@Body('userId') userId: string) {
    return this.progressService.skip(userId ?? this.tenantContext.tenantId);
  }
}
