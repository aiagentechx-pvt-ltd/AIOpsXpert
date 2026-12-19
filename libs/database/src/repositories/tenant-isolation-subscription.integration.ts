import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { TenantSubscription } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmSubscriptionRepository } from './typeorm-pricing.repository';
import { SubscriptionEntity } from '../entities/pricing.entity';

describe('Tenant Isolation Integration (Subscriptions)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const ASSETS_BEFORE = 3;
  const ASSETS_AFTER = 4;

  let subscriptionRepo: TypeOrmSubscriptionRepository;

  function subscriptionFor(tenantId: string): TenantSubscription {
    return {
      id: uuidv4(),
      tenantId,
      planId: 'plan_free',
      status: 'active',
      billingCycle: 'monthly',
      currentPeriodStart: new Date('2026-12-01T00:00:00Z'),
      currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
      cancelAtPeriodEnd: false,
      usage: {
        assetsCount: ASSETS_BEFORE,
        usersCount: 1,
        sitesCount: 1,
        monthlyWorkOrderCount: 0,
        storageBytes: 0,
      },
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    subscriptionRepo = new TypeOrmSubscriptionRepository(AppDataSource.getRepository(SubscriptionEntity));

    await subscriptionRepo.saveSubscription(subscriptionFor(TENANT_A));
    await subscriptionRepo.saveSubscription(subscriptionFor(TENANT_B));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(SubscriptionEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(SubscriptionEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#13 TC4 tenant A's usage update never changes tenant B's subscription", async () => {
    const subscriptionForA = await subscriptionRepo.findByTenantId(TENANT_A);
    expect(subscriptionForA?.tenantId).toBe(TENANT_A);

    await subscriptionRepo.updateUsage(TENANT_A, { assetsCount: ASSETS_AFTER });

    const updatedForA = await subscriptionRepo.findByTenantId(TENANT_A);
    const untouchedForB = await subscriptionRepo.findByTenantId(TENANT_B);
    expect(updatedForA?.usage.assetsCount).toBe(ASSETS_AFTER);
    expect(untouchedForB?.tenantId).toBe(TENANT_B);
    expect(untouchedForB?.usage.assetsCount).toBe(ASSETS_BEFORE);
  });
});
