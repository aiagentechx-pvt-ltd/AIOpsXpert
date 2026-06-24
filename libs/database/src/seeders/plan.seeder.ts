import { DataSource } from 'typeorm';
import { SubscriptionTier, SubscriptionPlan } from '@aiopsxpert/domain';
import { PricingPlanEntity } from '../entities/pricing.entity';

export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan_free',
    name: 'Free',
    tier: SubscriptionTier.Free,
    monthlyPrice: 0,
    yearlyPrice: 0,
    currency: 'USD',
    isActive: true,
    limits: {
      maxAssets: 50,
      maxUsers: 5,
      maxSites: 1,
      maxWorkOrdersPerMonth: 100,
      maxStorageGb: 1,
      features: ['basic_maintenance', 'mobile_app', 'public_portal']
    }
  },
  {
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
      features: ['basic_maintenance', 'mobile_app', 'public_portal', 'calibration', 'oee_basic', 'offline_mode']
    }
  },
  {
    id: 'plan_pro',
    name: 'Professional',
    tier: SubscriptionTier.Pro,
    monthlyPrice: 199,
    yearlyPrice: 1990,
    currency: 'USD',
    isActive: true,
    limits: {
      maxAssets: 1000,
      maxUsers: 50,
      maxSites: 10,
      maxWorkOrdersPerMonth: 2000,
      maxStorageGb: 50,
      features: ['basic_maintenance', 'mobile_app', 'public_portal', 'calibration', 'oee_pro', 'offline_mode', 'automation_rules', 'custom_reports', 'api_access']
    }
  },
  {
    id: 'plan_enterprise',
    name: 'Enterprise',
    tier: SubscriptionTier.Enterprise,
    monthlyPrice: 999,
    yearlyPrice: 9990,
    currency: 'USD',
    isActive: true,
    limits: {
      maxAssets: -1,
      maxUsers: -1,
      maxSites: -1,
      maxWorkOrdersPerMonth: -1,
      maxStorageGb: 500,
      features: ['*']
    }
  }
];

export async function seedSubscriptionPlans(dataSource: DataSource) {
  const repository = dataSource.getRepository(PricingPlanEntity);
  
  for (const plan of DEFAULT_PLANS) {
    const existing = await repository.findOneBy({ id: plan.id });
    if (!existing) {
      await repository.save(plan);
      console.log(`Seeded plan: ${plan.name}`);
    }
  }
}
