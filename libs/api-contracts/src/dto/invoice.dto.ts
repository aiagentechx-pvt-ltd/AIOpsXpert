import { IsString, IsNotEmpty, IsOptional, IsNumber, IsUUID, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { BaseRequest } from '../index';

export class InvoiceLineItemDto {
  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsNumber()
  quantity!: number;

  @IsNumber()
  unitPrice!: number;
}

export class CreateInvoiceRequest extends BaseRequest {
  @IsUUID()
  @IsNotEmpty()
  vendorId!: string;

  @IsUUID()
  @IsOptional()
  contractId?: string;

  @IsString()
  @IsNotEmpty()
  invoiceNumber!: string;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsString()
  @IsOptional()
  attachmentUrl?: string;

  @IsNumber()
  @IsOptional()
  taxAmount?: number;

  @IsNumber()
  @IsOptional()
  discountAmount?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineItemDto)
  lineItems!: InvoiceLineItemDto[];
}

export class SubmitInvoiceRequest extends BaseRequest {
  @IsNumber()
  @IsOptional()
  expectedVersion?: number;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class ApproveInvoiceRequest extends BaseRequest {
  @IsNumber()
  @IsOptional()
  expectedVersion?: number;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class RejectInvoiceRequest extends BaseRequest {
  @IsNumber()
  @IsOptional()
  expectedVersion?: number;

  @IsString()
  @IsNotEmpty()
  reason!: string;
}
