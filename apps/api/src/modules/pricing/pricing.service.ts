import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { 
  SUBSCRIPTION_REPOSITORY, 
  SubscriptionRepository,
  PRICING_PLAN_REPOSITORY,
  PricingPlanRepository,
  PricingTier,
  TenantContext,
  PlanEnforcementEngine,
  UsageMetrics
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

@Injectable()
export class PricingService implements OnModuleInit {

  constructor(
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subRepo: SubscriptionRepository,
    @Inject(PRICING_PLAN_REPOSITORY) private readonly planRepo: PricingPlanRepository,
    private readonly tenantContext: TenantContext,
    private readonly engine: PlanEnforcementEngine
  ) {}

  async onModuleInit() {
    // Seed default plans if they don't exist
    const plans = await this.planRepo.findAll();
    if (plans.length === 0) {
      // In a real app, we'd use a seeder. This is just for demonstration.
    }
  }

  async getPlans() {
    return this.planRepo.findAll();
  }

  async getCurrentSubscription() {
    return this.subRepo.findByTenant(this.tenantContext.tenantId);
  }

  async subscribe(planId: string) {
    const plan = await this.planRepo.findById(planId);
    if (!plan) throw new Error('Plan not found');

    const now = new Date();
    const nextMonth = new Date();
    nextMonth.setMonth(now.getMonth() + 1);

    const sub = {
      id: createId('sub'),
      tenantId: this.tenantContext.tenantId,
      planId: plan.id,
      status: 'ACTIVE' as const,
      currentPeriodStart: now,
      currentPeriodEnd: nextMonth,
      cancelAtPeriodEnd: false
    };

    return this.subRepo.save(sub);
  }

  // Example of how the engine is used in business logic
  async checkAssetLimit(usage: UsageMetrics) {
    const sub = await this.getCurrentSubscription();
    if (!this.engine.isSubscriptionActive(sub)) {
      throw new Error('No active subscription found');
    }
    
    // Fallback for TS since we just checked, but need planId
    if (!sub) throw new Error('No sub');

    const plan = await this.planRepo.findById(sub.planId);
    if (!plan) throw new Error('Plan not found');

    return this.engine.canAddAsset(plan, usage);
  }
}
