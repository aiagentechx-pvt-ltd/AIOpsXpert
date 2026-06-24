import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { PricingController } from './pricing.controller';
import { PricingService } from './pricing.service';
import { PlanEnforcementEngine, SUBSCRIPTION_REPOSITORY, PRICING_PLAN_REPOSITORY, TenantContext } from '@aiopsxpert/domain';
import {
  AppDataSource,
  SubscriptionEntity,
  PricingPlanEntity,
  TypeOrmSubscriptionRepository,
  TypeOrmPricingPlanRepository,
} from '@aiopsxpert/database';

@Module({
  controllers: [PricingController],
  providers: [
    PricingService,
    { provide: PlanEnforcementEngine, useValue: new PlanEnforcementEngine() },
    {
      provide: SUBSCRIPTION_REPOSITORY,
      useFactory: () => new TypeOrmSubscriptionRepository(AppDataSource.getRepository(SubscriptionEntity)),
    },
    {
      provide: PRICING_PLAN_REPOSITORY,
      useFactory: () => new TypeOrmPricingPlanRepository(AppDataSource.getRepository(PricingPlanEntity)),
    },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
  ],
  exports: [PricingService],
})
export class PricingModule {}
