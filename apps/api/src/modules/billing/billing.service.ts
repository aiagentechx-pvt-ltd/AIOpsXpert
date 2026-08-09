import { Injectable, Inject, Logger } from '@nestjs/common';
import { RazorpayConnector } from '@aiopsxpert/integration';
import {
  EVENT_BUS,
  TenantContext,
  SUBSCRIPTION_REPOSITORY,
  SubscriptionRepository,
  PRICING_PLAN_REPOSITORY,
  PricingPlanRepository,
  TenantSubscription,
  SubscriptionTier,
  EntityNotFoundError,
  ValidationError,
  UnauthorizedError,
} from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';
import { BillingEngine } from '@aiopsxpert/billing';
import { createId } from '@aiopsxpert/utils';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private readonly razorpay: RazorpayConnector;
  private readonly webhookSecret: string;

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    private readonly tenantContext: TenantContext,
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subscriptionRepo: SubscriptionRepository,
    @Inject(PRICING_PLAN_REPOSITORY) private readonly planRepo: PricingPlanRepository,
  ) {
    this.razorpay = new RazorpayConnector(
      process.env.RAZORPAY_KEY_ID ?? '',
      process.env.RAZORPAY_KEY_SECRET ?? '',
    );
    this.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? '';
  }

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async getPlans() {
    const plans = await this.planRepo.findAll();
    // Ensure free plan exists
    if (!plans.find(p => p.tier === SubscriptionTier.Free)) {
      return this.seedDefaultPlans();
    }
    return plans;
  }

  async getCurrentSubscription() {
    const sub = await this.subscriptionRepo.findByTenantId(this.tenantId);
    if (!sub) {
      // Auto-provision free tier on first call
      return this.provisionFreeTier(this.tenantId);
    }
    const plan = await this.planRepo.findById(sub.planId);
    return { ...sub, plan };
  }

  async getUsageStatus() {
    const sub = await this.subscriptionRepo.findByTenantId(this.tenantId);
    if (!sub) throw new EntityNotFoundError('Subscription');
    const plan = await this.planRepo.findById(sub.planId);
    if (!plan) throw new EntityNotFoundError('PricingPlan', sub.planId);
    return {
      usage: BillingEngine.getUsageStatus(plan, sub.usage),
      planName: plan.name,
      tier: plan.tier,
      currentPeriodEnd: sub.currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      razorpaySubscriptionId: sub.razorpaySubscriptionId,
    };
  }

  /**
   * Creates a Razorpay subscription and returns the hosted checkout URL
   * so the frontend can redirect the user to complete UPI Autopay mandate.
   */
  async createSubscription(planId: string, notifyPhone?: string, notifyEmail?: string) {
    const plan = await this.planRepo.findById(planId);
    if (!plan) throw new EntityNotFoundError('PricingPlan', planId);

    if (plan.tier === SubscriptionTier.Free) {
      return this.provisionFreeTier(this.tenantId);
    }

    const rzpPlanId = (plan as any).razorpayPlanId as string | undefined;
    if (!rzpPlanId) {
      throw new ValidationError(`No Razorpay plan_id configured for plan ${plan.name}`);
    }

    this.logger.log(`Creating Razorpay subscription for tenant ${this.tenantId}, plan ${plan.name}`);

    const rzpSub = await this.razorpay.createSubscription({
      planId: rzpPlanId,
      tenantId: this.tenantId,
      notifyInfo: {
        notify_phone: notifyPhone,
        notify_email: notifyEmail,
      },
    });

    // Persist a "pending" subscription record
    const subRecord: TenantSubscription = {
      id: createId('sub'),
      tenantId: this.tenantId,
      planId: plan.id,
      status: 'active',
      billingCycle: 'monthly',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      razorpaySubscriptionId: rzpSub.id,
      usage: {
        assetsCount: 0,
        usersCount: 0,
        sitesCount: 0,
        monthlyWorkOrderCount: 0,
        storageBytes: 0,
      },
    };
    await this.subscriptionRepo.saveSubscription(subRecord);

    return {
      subscriptionId: rzpSub.id,
      checkoutUrl: rzpSub.short_url,
      status: rzpSub.status,
    };
  }

  async cancelSubscription(atPeriodEnd = true) {
    const sub = await this.subscriptionRepo.findByTenantId(this.tenantId);
    if (!sub) throw new EntityNotFoundError('Subscription');
    if (!sub.razorpaySubscriptionId) throw new ValidationError('No Razorpay subscription linked');

    await this.razorpay.cancelSubscription(sub.razorpaySubscriptionId, atPeriodEnd);
    sub.cancelAtPeriodEnd = atPeriodEnd;
    if (!atPeriodEnd) sub.status = 'canceled';
    await this.subscriptionRepo.saveSubscription(sub);

    return { cancelled: true, atPeriodEnd };
  }

  /**
   * Razorpay webhook handler. Verifies the HMAC signature, updates the
   * subscription record, and publishes a domain event.
   */
  async handleWebhook(rawBody: string, signature: string) {
    // FAIL CLOSED when unconfigured. This route is @Public() — it has to be,
    // Razorpay cannot present a JWT — so the HMAC signature is the ONLY thing
    // authenticating the caller. The previous `if (this.webhookSecret)` meant
    // an unset secret skipped verification entirely and accepted any anonymous
    // POST, which then wrote subscription rows and published domain events
    // straight from the attacker-supplied body.
    //
    // That was latent while boot required RAZORPAY_WEBHOOK_SECRET. Payments are
    // now optional (see assertProductionEnv in main.ts), so an unconfigured
    // deployment is the NORMAL case and this path is reachable in production.
    // Refusing is the only safe answer: with no secret there is no way to tell
    // a genuine Razorpay call from a forged one.
    if (!this.webhookSecret) {
      throw new UnauthorizedError(
        'Razorpay webhook received but RAZORPAY_WEBHOOK_SECRET is not configured — refusing to process an unverifiable payload.',
      );
    }

    const valid = this.razorpay.verifyWebhookSignature(rawBody, signature, this.webhookSecret);
    if (!valid) throw new UnauthorizedError('Invalid Razorpay webhook signature');

    const body = JSON.parse(rawBody);
    const event: string = body.event ?? '';
    const subEntity = body.payload?.subscription?.entity;
    const tenantId: string = subEntity?.notes?.tenantId ?? '';

    this.logger.log(`Razorpay webhook: ${event} tenant=${tenantId}`);

    if (event === 'subscription.activated' && tenantId) {
      const plan = await this.resolveRazorpayPlan(subEntity?.plan_id);
      const existing = await this.subscriptionRepo.findByTenantId(tenantId);

      const subData: TenantSubscription = {
        id: existing?.id ?? createId('sub'),
        tenantId,
        planId: plan?.id ?? 'plan_unknown',
        status: 'active',
        billingCycle: 'monthly',
        currentPeriodStart: subEntity?.current_start ? new Date(subEntity.current_start * 1000) : new Date(),
        currentPeriodEnd: subEntity?.current_end ? new Date(subEntity.current_end * 1000) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        cancelAtPeriodEnd: false,
        razorpaySubscriptionId: subEntity?.id,
        usage: existing?.usage ?? {
          assetsCount: 0,
          usersCount: 0,
          sitesCount: 0,
          monthlyWorkOrderCount: 0,
          storageBytes: 0,
        },
      };
      await this.subscriptionRepo.saveSubscription(subData);
    }

    if (event === 'subscription.cancelled' && tenantId) {
      const existing = await this.subscriptionRepo.findByTenantId(tenantId);
      if (existing) {
        existing.status = 'canceled';
        existing.cancelAtPeriodEnd = false;
        await this.subscriptionRepo.saveSubscription(existing);
        // Downgrade to free
        await this.provisionFreeTier(tenantId);
      }
    }

    await this.eventBus.publish({
      tenantId: tenantId || 'system',
      eventType: `billing.${event}`,
      sourceSystem: 'Razorpay',
      payload: body.payload,
    });

    return { received: true };
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private async provisionFreeTier(tenantId: string): Promise<TenantSubscription> {
    const freePlan = await this.planRepo.findByTier(SubscriptionTier.Free);
    const planId = freePlan?.id ?? 'plan_free';
    const sub: TenantSubscription = {
      id: createId('sub'),
      tenantId,
      planId,
      status: 'active',
      billingCycle: 'monthly',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      usage: { assetsCount: 0, usersCount: 0, sitesCount: 0, monthlyWorkOrderCount: 0, storageBytes: 0 },
    };
    await this.subscriptionRepo.saveSubscription(sub);
    return sub;
  }

  private async resolveRazorpayPlan(rzpPlanId: string | undefined) {
    if (!rzpPlanId) return null;
    const all = await this.planRepo.findAll();
    return all.find((p: any) => p.razorpayPlanId === rzpPlanId) ?? null;
  }

  private async seedDefaultPlans() {
    // seed happens in onboarding; return empty array gracefully
    return [];
  }
}
