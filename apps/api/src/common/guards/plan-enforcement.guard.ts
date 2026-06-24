import { Injectable, CanActivate, ExecutionContext, SetMetadata, ForbiddenException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BillingEngine } from '@aiopsxpert/billing';
import { SUBSCRIPTION_REPOSITORY, SubscriptionRepository, PRICING_PLAN_REPOSITORY, PricingPlanRepository } from '@aiopsxpert/domain';

export const REQUIRES_FEATURE_KEY = 'requires_feature';
export const RequiresFeature = (feature: string) => SetMetadata(REQUIRES_FEATURE_KEY, feature);

@Injectable()
export class PlanEnforcementGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Inject(SUBSCRIPTION_REPOSITORY)
    private readonly subscriptionRepo: SubscriptionRepository,
    @Inject(PRICING_PLAN_REPOSITORY)
    private readonly planRepo: PricingPlanRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const feature = this.reflector.getAllAndOverride<string>(REQUIRES_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!feature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    // Assuming tenantId is attached to request by AuthGuard or similar middleware
    const tenantId = request.user?.tenantId || request.headers['x-tenant-id'];

    if (!tenantId) {
      throw new ForbiddenException('Tenant context missing');
    }

    const subscription = await this.subscriptionRepo.findByTenantId(tenantId);
    if (!subscription || subscription.status !== 'active') {
      throw new ForbiddenException('No active subscription found for this tenant');
    }

    const plan = await this.planRepo.findById(subscription.planId);
    if (!plan) {
      throw new ForbiddenException('Subscription plan not found');
    }

    const hasAccess = BillingEngine.checkFeatureAccess(plan, feature);
    if (!hasAccess) {
      throw new ForbiddenException(`Feature "${feature}" is not available on your current "${plan.name}" plan. Please upgrade to unlock.`);
    }

    return true;
  }
}
