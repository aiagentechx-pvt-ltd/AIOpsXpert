import { Controller, Get, Post, Body, Param, Req, Headers, BadRequestException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { ProcessPaymentRequest } from '@aiopsxpert/api-contracts';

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
  async handleStripeWebhook(@Req() req: any, @Headers('stripe-signature') signature: string) {
    if (!signature) throw new BadRequestException('Missing stripe signature');
    return this.paymentsService.handleWebhook('stripe', req.body, signature);
  }

  @Post('webhook/razorpay')
  async handleRazorpayWebhook(@Req() req: any, @Headers('x-razorpay-signature') signature: string) {
    if (!signature) throw new BadRequestException('Missing razorpay signature');
    return this.paymentsService.handleWebhook('razorpay', req.body, signature);
  }
}
