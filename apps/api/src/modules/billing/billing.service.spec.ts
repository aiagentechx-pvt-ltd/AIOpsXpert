import { createHmac } from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  PricingPlanRepository,
  SubscriptionPlan,
  SubscriptionRepository,
  SubscriptionTier,
  TenantContext,
  TenantSubscription,
} from '@aiopsxpert/domain';
import { InMemoryEventBus } from '@aiopsxpert/event-bus';
import { BillingService } from './billing.service';

const TENANT_ID = '3f0c1b52-7a55-4c0e-9d8a-0b5f0a6f4a11';
const WEBHOOK_SECRET = 'webhook-secret-for-tests';

const STARTER_PLAN = {
  id: 'plan_starter',
  tier: SubscriptionTier.Starter,
  name: 'Starter',
  monthlyPrice: 49,
  yearlyPrice: 490,
  currency: 'INR',
  limits: { maxAssets: 200, maxUsers: 15, maxSites: 3, maxWorkOrdersPerMonth: 500, maxStorageGb: 10, features: [] },
  isActive: true,
  razorpayPlanId: 'plan_rzp_starter',
};

/** Refuses ids that are not uuids, as the uuid column of `tenant_subscriptions` does. */
class InMemorySubscriptions {
  readonly rows = new Map<string, TenantSubscription>();

  async findByTenantId(tenantId: string): Promise<TenantSubscription | null> {
    return [...this.rows.values()].find((row) => row.tenantId === tenantId) ?? null;
  }

  async saveSubscription(subscription: TenantSubscription): Promise<TenantSubscription> {
    if (!isUuid(subscription.id)) {
      throw new Error(`invalid input syntax for type uuid: "${subscription.id}"`);
    }
    this.rows.set(subscription.id, { ...subscription });
    return subscription;
  }
}

function setUp(plans: SubscriptionPlan[] = []) {
  const subscriptions = new InMemorySubscriptions();
  const planRepo: Partial<PricingPlanRepository> = {
    findAll: async () => plans,
    findById: async (planId) => plans.find((plan) => plan.id === planId) ?? null,
    findByTier: async (tier) => plans.find((plan) => plan.tier === tier) ?? null,
  };
  // Partial<> keeps the methods type-checked; the ones left out are never called by these flows.
  const service = new BillingService(
    new InMemoryEventBus(),
    TenantContext.create({ tenantId: TENANT_ID }),
    subscriptions as Partial<SubscriptionRepository> as SubscriptionRepository,
    planRepo as PricingPlanRepository,
  );
  return { service, subscriptions };
}

describe('BillingService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('#33 TC2 a second call for the current subscription creates no duplicate', async () => {
    const { service, subscriptions } = setUp();

    const first = await service.getCurrentSubscription();
    const second = await service.getCurrentSubscription();

    expect(isUuid(first.id)).toBe(true);
    expect(second.id).toBe(first.id);
    expect([...subscriptions.rows.keys()]).toEqual([first.id]);
  });

  it('#33 TC2 a paid subscription is stored with a uuid id', async () => {
    const razorpayReply = { id: 'sub_rzp_1', short_url: 'https://rzp.example/checkout', status: 'created' };
    vi.stubGlobal('fetch', async () => Response.json(razorpayReply));
    const { service, subscriptions } = setUp([STARTER_PLAN]);

    await service.createSubscription(STARTER_PLAN.id);

    const [stored, ...others] = subscriptions.rows.values();
    expect(isUuid(stored.id)).toBe(true);
    expect(stored).toMatchObject({
      tenantId: TENANT_ID,
      planId: STARTER_PLAN.id,
      razorpaySubscriptionId: 'sub_rzp_1',
    });
    expect(others).toEqual([]);
  });

  it('#33 TC2 an activated Razorpay subscription is stored with a uuid id', async () => {
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', WEBHOOK_SECRET);
    const { service, subscriptions } = setUp([STARTER_PLAN]);
    const rawBody = JSON.stringify({
      event: 'subscription.activated',
      payload: {
        subscription: {
          entity: { id: 'sub_rzp_1', plan_id: STARTER_PLAN.razorpayPlanId, notes: { tenantId: TENANT_ID } },
        },
      },
    });
    const signature = createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');

    await service.handleWebhook(rawBody, signature);

    const [stored, ...others] = subscriptions.rows.values();
    expect(isUuid(stored.id)).toBe(true);
    expect(stored).toMatchObject({
      tenantId: TENANT_ID,
      planId: STARTER_PLAN.id,
      razorpaySubscriptionId: 'sub_rzp_1',
    });
    expect(others).toEqual([]);
  });
});
