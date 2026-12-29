import { SubscriptionPlan, SubscriptionTier } from '@aiopsxpert/domain';

export {
  ContractCreditEngine,
  CONTRACT_CREDIT_ENGINE_VERSION,
  AVG_HOURS_PER_MONTH,
  assertOwnershipAllowsContract,
  InvalidCreditConfigError,
  type ContractCreditAssetSnapshot,
  type ContractCreditBreachInput,
  type ContractCreditResult,
} from './contract-credit.engine';

export { findContractSlaBreaches, type ContractSlaBreach, type ContractSlaBreachInput } from './contract-sla-breach.rules';

export { assertContractTermsAreValid } from './contract-terms.rules';

export class PlanLimitExceededError extends Error {
  constructor(
    public metric: string,
    public limit: number,
    public current: number,
  ) {
    super(`Plan limit exceeded for ${metric}: limit is ${limit}, current is ${current}`);
    this.name = 'PlanLimitExceededError';
  }
}

export class FeatureNotAvailableError extends Error {
  constructor(
    public featureKey: string,
    public tier: SubscriptionTier,
  ) {
    super(`Feature "${featureKey}" is not available on the ${tier} plan.`);
    this.name = 'FeatureNotAvailableError';
  }
}

export class BillingEngine {
  /**
   * Checks if a tenant has access to a specific feature based on their plan.
   */
  static checkFeatureAccess(plan: SubscriptionPlan, featureKey: string): boolean {
    if (!plan.isActive) return false;

    // Enterprise plan has everything
    if (plan.tier === SubscriptionTier.Enterprise) return true;

    return plan.limits.features.includes(featureKey);
  }

  /**
   * Checks if a usage metric is within plan limits.
   * Throws PlanLimitExceededError if limit is reached.
   */
  static validateUsage(
    plan: SubscriptionPlan,
    metric: 'assetsCount' | 'usersCount' | 'sitesCount' | 'monthlyWorkOrderCount' | 'storageBytes',
    currentValue: number,
  ): void {
    let limit: number;

    switch (metric) {
      case 'assetsCount':
        limit = plan.limits.maxAssets;
        break;
      case 'usersCount':
        limit = plan.limits.maxUsers;
        break;
      case 'sitesCount':
        limit = plan.limits.maxSites;
        break;
      case 'monthlyWorkOrderCount':
        limit = plan.limits.maxWorkOrdersPerMonth;
        break;
      case 'storageBytes':
        limit = plan.limits.maxStorageGb * 1024 * 1024 * 1024;
        break;
      default:
        return;
    }

    // -1 often denotes unlimited
    if (limit !== -1 && currentValue >= limit) {
      throw new PlanLimitExceededError(metric, limit, currentValue);
    }
  }

  /**
   * Returns a breakdown of usage vs limits.
   */
  static getUsageStatus(plan: SubscriptionPlan, usage: any) {
    return {
      assets: { used: usage.assetsCount, limit: plan.limits.maxAssets },
      users: { used: usage.usersCount, limit: plan.limits.maxUsers },
      sites: { used: usage.sitesCount, limit: plan.limits.maxSites },
      workOrders: { used: usage.monthlyWorkOrderCount, limit: plan.limits.maxWorkOrdersPerMonth },
      storage: { used: usage.storageBytes, limit: plan.limits.maxStorageGb * 1024 * 1024 * 1024 },
    };
  }
}
