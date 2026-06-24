import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PricingService } from './pricing.service';
import { 
  PlanEnforcementEngine, 
  UsageMetrics,
  ASSET_REPOSITORY, AssetRepository,
  WORKFORCE_REPOSITORY, WorkforceRepository,
  SITE_REPOSITORY, SiteRepository,
  TenantContext,
  SubscriptionTier
} from '@aiopsxpert/domain';

// Custom decorator to specify which limit to check
export const RequirePlanLimit = (limitType: 'asset' | 'user' | 'site') => {
  return (target: any, key: string, descriptor: PropertyDescriptor) => {
    Reflector.createDecorator<string>()(limitType)(target, key, descriptor);
  };
};

@Injectable()
export class PlanEnforcementGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly pricingService: PricingService,
    @Inject(ASSET_REPOSITORY) private readonly assetRepo: AssetRepository,
    @Inject(WORKFORCE_REPOSITORY) private readonly workforceRepo: WorkforceRepository,
    @Inject(SITE_REPOSITORY) private readonly siteRepo: SiteRepository,
    private readonly tenantContext: TenantContext,
    private readonly engine: PlanEnforcementEngine
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const limitType = this.reflector.get<string>('limitType', context.getHandler());
    if (!limitType) return true; // No limit check required

    const tenantId = this.tenantContext.tenantId;

    const sub = await this.pricingService.getCurrentSubscription();
    const plans = await this.pricingService.getPlans();
    
    // Default to FREE plan if no active subscription
    const plan = sub ? plans.find(p => p.id === sub.planId) : plans.find(p => p.tier === SubscriptionTier.Free);
    
    if (!plan) {
      throw new ForbiddenException('No pricing plan found for this tenant.');
    }

    
    // Get actual usage counts from repositories
    const [totalAssets, activeUsers, totalSites] = await Promise.all([
      this.assetRepo.countByTenant(tenantId),
      this.workforceRepo.countUsersByTenant(tenantId),
      this.siteRepo.countActive(tenantId)
    ]);

    const currentUsage: UsageMetrics = {
      tenantId,
      activeUsers,
      totalAssets,
      totalSites,
      monthlyWorkOrderCount: 0, // TODO: Fetch from WoRepository
      storageBytes: 0 // TODO: Fetch from StorageService
    };

    try {
      if (limitType === 'asset') {
        return this.engine.canAddAsset(plan, currentUsage);
      } else if (limitType === 'user') {
        return this.engine.canAddUser(plan, currentUsage);
      } else if (limitType === 'site') {
        return this.engine.canAddSite(plan, currentUsage);
      }
    } catch (error: any) {
      throw new ForbiddenException(error.message);
    }

    return true;
  }
}
