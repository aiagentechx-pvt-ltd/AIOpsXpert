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
import { Public } from '../../common/guards/auth.guard';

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
  createSubscription(
    @Body() body: { planId: string; notifyPhone?: string; notifyEmail?: string },
  ) {
    return this.billingService.createSubscription(body.planId, body.notifyPhone, body.notifyEmail);
  }

  @Post('subscriptions/current/cancel')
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
