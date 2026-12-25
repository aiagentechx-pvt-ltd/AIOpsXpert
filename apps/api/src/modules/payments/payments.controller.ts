import { Controller, Get, Post, Body, Param, Req, Headers, RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PaymentsService } from './payments.service';
import { ProcessPaymentRequest } from '@aiopsxpert/api-contracts';
import { Public } from '../../common/guards/auth.guard';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  async listPayments() {
    return this.paymentsService.listPayments();
  }

  @Get('summary')
  async getSummary() {
    return this.paymentsService.getFinancialSummary();
  }

  @Get(':id')
  async getPayment(@Param('id') id: string) {
    return this.paymentsService.getPayment(id);
  }

  @Post()
  async processPayment(@Body() body: ProcessPaymentRequest) {
    return this.paymentsService.processPayment(body);
  }

  @Post('webhook/stripe')
  async handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ) {
    const rawBody = (req.rawBody ?? Buffer.alloc(0)).toString('utf-8');
    return this.paymentsService.handleWebhook('stripe', rawBody, signature);
  }

  /** Public because Razorpay cannot sign in. The service checks the signature before it reads the event. */
  @Public()
  @Post('webhook/razorpay')
  async handleRazorpayWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
  ) {
    const rawBody = (req.rawBody ?? Buffer.alloc(0)).toString('utf-8');
    return this.paymentsService.handleWebhook('razorpay', rawBody, signature);
  }
}
