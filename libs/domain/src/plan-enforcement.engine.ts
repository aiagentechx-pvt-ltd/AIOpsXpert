import { TenantSubscription, SubscriptionPlan, SubscriptionTier, UsageMetrics } from './interfaces';
import { PlanLimitExceededError } from './errors';

export class PlanEnforcementEngine {
  /**
   * Evaluates if the current usage allows adding a new asset.
   * Throws PlanLimitExceededError if limit is reached.
   */
  canAddAsset(plan: SubscriptionPlan, usage: UsageMetrics): boolean {
    if (plan.tier === SubscriptionTier.Enterprise) return true; // Unlimited
    if (usage.totalAssets >= plan.limits.maxAssets) {
      throw new PlanLimitExceededError('Assets', plan.name);
    }
    return true;
  }

  /**
   * Evaluates if the current usage allows adding a new user.
   */
  canAddUser(plan: SubscriptionPlan, usage: UsageMetrics): boolean {
    if (plan.tier === SubscriptionTier.Enterprise) return true; // Unlimited
    if (usage.activeUsers >= plan.limits.maxUsers) {
      throw new PlanLimitExceededError('Users', plan.name);
    }
    return true;
  }

  /**
   * Evaluates if the current usage allows adding a new site.
   */
  canAddSite(plan: SubscriptionPlan, usage: UsageMetrics): boolean {
    if (plan.tier === SubscriptionTier.Enterprise) return true; // Unlimited
    if (usage.totalSites >= plan.limits.maxSites) {
      throw new PlanLimitExceededError('Sites', plan.name);
    }
    return true;
  }

  /**
   * Validates if a subscription is active and provides access.
   */
  isSubscriptionActive(subscription: TenantSubscription | null): boolean {
    if (!subscription) return false;
    
    const now = new Date();
    if (subscription.status !== 'active' && subscription.status !== 'trialing') return false;
    if (now < subscription.currentPeriodStart || now > subscription.currentPeriodEnd) return false;
    
    return true;
  }
}
