import { IsEnum, IsNumber, IsOptional, IsString, Min, IsNotEmpty } from 'class-validator';
import { PaymentMethod } from '@aiopsxpert/domain';

export class ProcessPaymentRequest {
  @IsString()
  @IsNotEmpty()
  invoiceId!: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsString()
  currency!: string;

  @IsString()
  paymentMethod!: string;

  @IsString()
  @IsOptional()
  paymentId?: string;

  @IsString()
  @IsOptional()
  gatewayStatus?: string;

  @IsOptional()
  gatewayResponse?: any;
}

export class PaymentCallbackRequest {
  @IsString()
  paymentId!: string;

  @IsString()
  gatewayStatus!: string;

  @IsOptional()
  gatewayResponse?: any;
}
