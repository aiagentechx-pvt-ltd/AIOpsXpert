import { Controller, Get, Post, Body, Param } from '@nestjs/common';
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

  @Post('subscribe/:planId')
  subscribe(@Param('planId') planId: string) {
    return this.pricingService.subscribe(planId);
  }
}
