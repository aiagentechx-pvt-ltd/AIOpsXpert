import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { PricingService } from './pricing.service';

@Controller('pricing')
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Get('plans')
  getPlans() {
    return this.pricingService.getPlans();
  }

  @Get('subscription')
  getCurrentSubscription() {
    return this.pricingService.getCurrentSubscription();
  }

  /** The permission is on this route only: every signed-in user may read the plans and the current subscription. */
  @Post('subscribe/:planId')
  @RequirePermissions('settings:manage')
  subscribe(@Param('planId') planId: string) {
    return this.pricingService.subscribe(planId);
  }
}
