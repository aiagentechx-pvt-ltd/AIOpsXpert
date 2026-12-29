import { Controller, Post, Get, Patch, Body, Param } from '@nestjs/common';
import { TenantOnboardingService } from './tenant-onboarding.service';
import { TenantSampleDataService } from './tenant-sample-data.service';
import { TenantOnboardingProgressService } from './tenant-onboarding-progress.service';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { MarkOnboardingStepRequest, SeedSampleDataRequest } from '@aiopsxpert/api-contracts';
import { TenantContext, UnauthorizedError } from '@aiopsxpert/domain';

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
  async onboardTenant(@Param('id') id: string, @Body('industry') industry: 'PHARMA' | 'AUTOMOTIVE' | 'GENERAL') {
    await this.onboardingService.seedTenant(id, industry);
    return { success: true, message: `Tenant ${id} onboarded with ${industry} templates` };
  }

  /**
   * Seeds a realistic but clearly labelled (isSampleData=true) dataset so
   * new users can explore the product without manually creating records.
   */
  @Post('current/seed-sample-data')
  @RequirePermissions('settings:manage')
  async seedSampleData(@Body() { industry }: SeedSampleDataRequest) {
    const result = await this.sampleDataService.seedSampleData(industry);
    return { success: true, ...result };
  }

  // ─── Onboarding wizard progress ──────────────────────────────────────────

  @Get('current/onboarding-progress')
  async getProgress() {
    return this.progressService.getProgress(this.signedInUserId());
  }

  @Patch('current/onboarding-progress/step')
  async markStep(@Body() { step }: MarkOnboardingStepRequest) {
    return this.progressService.markStep(this.signedInUserId(), step);
  }

  @Post('current/onboarding-progress/skip')
  async skipOnboarding() {
    return this.progressService.skip(this.signedInUserId());
  }

  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('The progress of the tour needs a signed-in user: the token carries no user id');
    }
    return userId;
  }
}
