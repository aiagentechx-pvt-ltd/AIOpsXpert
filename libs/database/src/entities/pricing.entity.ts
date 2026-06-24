import { Column, Entity, PrimaryColumn } from 'typeorm';
import { SubscriptionTier, SubscriptionPlan, TenantSubscription } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'subscription_plans' })
export class PricingPlanEntity implements SubscriptionPlan {
  @PrimaryColumn()
  id!: string;

  @Column()
  name!: string;

  @Column({ type: 'enum', enum: SubscriptionTier })
  tier!: SubscriptionTier;

  @Column({ name: 'monthly_price', type: 'numeric', precision: 10, scale: 2 })
  monthlyPrice!: number;

  @Column({ name: 'yearly_price', type: 'numeric', precision: 10, scale: 2 })
  yearlyPrice!: number;

  @Column()
  currency!: string;

  @Column({ type: 'jsonb' })
  limits!: SubscriptionPlan['limits'];

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}

@Entity({ name: 'tenant_subscriptions' })
export class SubscriptionEntity extends BaseTenantEntity implements TenantSubscription {
  @Column({ name: 'plan_id' })
  planId!: string;

  @Column()
  status!: 'active' | 'past_due' | 'canceled' | 'trialing';

  @Column({ name: 'billing_cycle' })
  billingCycle!: 'monthly' | 'yearly';

  @Column({ name: 'current_period_start', type: 'timestamptz' })
  currentPeriodStart!: Date;

  @Column({ name: 'current_period_end', type: 'timestamptz' })
  currentPeriodEnd!: Date;

  @Column({ name: 'trial_end', type: 'timestamptz', nullable: true })
  trialEnd?: Date;

  @Column({ name: 'cancel_at_period_end', default: false })
  cancelAtPeriodEnd!: boolean;

  @Column({ name: 'payment_method_id', nullable: true })
  paymentMethodId?: string;

  @Column({ name: 'razorpay_subscription_id', nullable: true })
  razorpaySubscriptionId?: string;

  @Column({ type: 'jsonb' })
  usage!: TenantSubscription['usage'];
}
