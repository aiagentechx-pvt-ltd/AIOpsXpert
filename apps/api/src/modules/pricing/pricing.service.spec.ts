import {
  PlanEnforcementEngine,
  PricingPlanRepository,
  SubscriptionPlan,
  SubscriptionRepository,
  SubscriptionTier,
  TenantContext,
  TenantSubscription
} from '@aiopsxpert/domain';
import { validate as isUuid } from 'uuid';
import { describe, expect, it, vi } from 'vitest';
import { PricingService } from './pricing.service';

describe('PricingService subscribe', () => {
  const starterPlan: SubscriptionPlan = {
    id: 'plan_starter',
    name: 'Starter',
    tier: SubscriptionTier.Starter,
    monthlyPrice: 49,
    yearlyPrice: 490,
    currency: 'USD',
    isActive: true,
    limits: {
      maxAssets: 200,
      maxUsers: 15,
      maxSites: 3,
      maxWorkOrdersPerMonth: 500,
      maxStorageGb: 10,
      features: []
    }
  };

  async function subscribeToStarterPlan(): Promise<TenantSubscription> {
    const storedSubscriptions: TenantSubscription[] = [];
    const storeSubscription = async (subscription: TenantSubscription) => {
      storedSubscriptions.push(subscription);
      return subscription;
    };
    const subscriptionRepo: SubscriptionRepository = {
      findByTenantId: vi.fn(),
      findByTenant: vi.fn(),
      save: storeSubscription,
      saveSubscription: storeSubscription,
      updateUsage: vi.fn(),
      incrementMonthlyWorkOrderCount: vi.fn()
    };
    const planRepo: PricingPlanRepository = {
      findAll: vi.fn(),
      findById: async (planId) => (planId === starterPlan.id ? starterPlan : null),
      findByTier: vi.fn(),
      savePlan: vi.fn()
    };
    const service = new PricingService(
      subscriptionRepo,
      planRepo,
      new TenantContext('tenant-a'),
      new PlanEnforcementEngine()
    );

    await service.subscribe(starterPlan.id);

    expect(storedSubscriptions).toHaveLength(1);
    return storedSubscriptions[0];
  }

  it('#34 TC2 subscribing stores a uuid id without a prefix', async () => {
    const subscription = await subscribeToStarterPlan();

    expect(isUuid(subscription.id)).toBe(true);
  });

  it('#34 TC2 subscribing stores an active monthly subscription with zero usage for the signed-in tenant', async () => {
    const subscription = await subscribeToStarterPlan();

    expect(subscription).toMatchObject({
      tenantId: 'tenant-a',
      planId: 'plan_starter',
      status: 'active',
      billingCycle: 'monthly',
      cancelAtPeriodEnd: false,
      usage: { assetsCount: 0, usersCount: 0, sitesCount: 0, monthlyWorkOrderCount: 0, storageBytes: 0 }
    });
  });
});
