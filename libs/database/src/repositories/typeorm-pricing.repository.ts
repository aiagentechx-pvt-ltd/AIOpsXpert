import { Repository } from 'typeorm';
import {
  SubscriptionPlan,
  TenantSubscription,
  SubscriptionRepository,
  PricingPlanRepository,
  SubscriptionTier
} from '@aiopsxpert/domain';
import { PricingPlanEntity, SubscriptionEntity } from '../entities/pricing.entity';

export class TypeOrmSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly repository: Repository<SubscriptionEntity>) {}

  private mapToDomain(entity: SubscriptionEntity): TenantSubscription {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      planId: entity.planId,
      status: entity.status,
      billingCycle: entity.billingCycle,
      currentPeriodStart: entity.currentPeriodStart,
      currentPeriodEnd: entity.currentPeriodEnd,
      trialEnd: entity.trialEnd,
      cancelAtPeriodEnd: entity.cancelAtPeriodEnd,
      paymentMethodId: entity.paymentMethodId,
      razorpaySubscriptionId: entity.razorpaySubscriptionId,
      usage: entity.usage
    };
  }

  private mapToEntity(domain: TenantSubscription): SubscriptionEntity {
    const entity = new SubscriptionEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.planId = domain.planId;
    entity.status = domain.status;
    entity.billingCycle = domain.billingCycle;
    entity.currentPeriodStart = domain.currentPeriodStart;
    entity.currentPeriodEnd = domain.currentPeriodEnd;
    entity.trialEnd = domain.trialEnd;
    entity.cancelAtPeriodEnd = domain.cancelAtPeriodEnd;
    entity.paymentMethodId = domain.paymentMethodId;
    entity.razorpaySubscriptionId = domain.razorpaySubscriptionId;
    entity.usage = domain.usage;
    return entity;
  }

  async findByTenantId(tenantId: string): Promise<TenantSubscription | null> {
    const entity = await this.repository.findOne({ 
      where: { tenantId }, 
      order: { currentPeriodEnd: 'DESC' } 
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByTenant(tenantId: string): Promise<TenantSubscription | null> {
    return this.findByTenantId(tenantId);
  }

  async saveSubscription(subscription: TenantSubscription): Promise<TenantSubscription> {
    const entity = this.mapToEntity(subscription);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async save(subscription: any): Promise<TenantSubscription> {
    return this.saveSubscription(subscription);
  }

  async updateUsage(tenantId: string, usage: Partial<TenantSubscription['usage']>): Promise<void> {
    const subscription = await this.repository.findOne({ where: { tenantId } });
    if (!subscription) return;
    
    subscription.usage = { ...subscription.usage, ...usage };
    await this.repository.save(subscription);
  }

  async incrementMonthlyWorkOrderCount(tenantId: string): Promise<void> {
    const subscription = await this.repository.findOne({ where: { tenantId } });
    if (!subscription) return;

    subscription.usage.monthlyWorkOrderCount += 1;
    await this.repository.save(subscription);
  }
}

export class TypeOrmPricingPlanRepository implements PricingPlanRepository {
  constructor(private readonly repository: Repository<PricingPlanEntity>
  ) {}

  private mapToDomain(entity: PricingPlanEntity): SubscriptionPlan {
    return {
      id: entity.id,
      tier: entity.tier,
      name: entity.name,
      monthlyPrice: Number(entity.monthlyPrice),
      yearlyPrice: Number(entity.yearlyPrice),
      currency: entity.currency,
      limits: entity.limits,
      isActive: entity.isActive
    };
  }

  async findAll(): Promise<SubscriptionPlan[]> {
    const entities = await this.repository.find({ where: { isActive: true } });
    return entities.map(this.mapToDomain);
  }

  async findById(planId: string): Promise<SubscriptionPlan | null> {
    const entity = await this.repository.findOne({ where: { id: planId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByTier(tier: SubscriptionTier): Promise<SubscriptionPlan | null> {
    const entity = await this.repository.findOne({ where: { tier } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async savePlan(plan: SubscriptionPlan): Promise<SubscriptionPlan> {
    const entity = new PricingPlanEntity();
    Object.assign(entity, plan);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }
}
