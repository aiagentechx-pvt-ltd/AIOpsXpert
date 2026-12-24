import {
  Controller,
  Get,
  Post,
  Body,
  Headers,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { BillingService } from './billing.service';
import { Public, RequirePermissions } from '../../common/guards/auth.guard';

/**
 * Every signed-in user may read the plans, the subscription and the usage. Starting and cancelling the subscription
 * need `settings:manage`. The rule is set per route, so a new route that changes the subscription must carry it too.
 */
@ApiTags('Billing')
@ApiBearerAuth('JWT')
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('plans')
  getPlans() {
    return this.billingService.getPlans();
  }

  @Get('subscription')
  getCurrentSubscription() {
    return this.billingService.getCurrentSubscription();
  }

  @Get('usage')
  getUsage() {
    return this.billingService.getUsageStatus();
  }

  /**
   * Create a Razorpay subscription for the given plan.
   * Returns `checkoutUrl` — the frontend redirects there for UPI Autopay mandate.
   */
  @Post('subscriptions')
  @RequirePermissions('settings:manage')
  createSubscription(
    @Body() body: { planId: string; notifyPhone?: string; notifyEmail?: string },
  ) {
    return this.billingService.createSubscription(body.planId, body.notifyPhone, body.notifyEmail);
  }

  @Post('subscriptions/current/cancel')
  @RequirePermissions('settings:manage')
  cancelSubscription(@Body() body: { immediate?: boolean }) {
    return this.billingService.cancelSubscription(!body.immediate);
  }

  /**
   * Razorpay calls this after payment events. Uses raw body for HMAC verification.
   * Registered as @Public — no JWT auth needed for webhooks.
   */
  @Public()
  @Post('webhook/razorpay')
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    const rawBody = (req.rawBody ?? Buffer.alloc(0)).toString('utf-8');
    return this.billingService.handleWebhook(rawBody, signature);
  }
}
