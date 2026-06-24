import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID, IsArray, IsNumber, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { BaseRequest } from '../index';
import { PurchaseOrderStatus } from '@aiopsxpert/domain';

export class PurchaseOrderItemDto {
  @IsUUID()
  @IsNotEmpty()
  partId!: string;

  @IsNumber()
  quantity!: number;

  @IsNumber()
  unitCost!: number;
}

export class CreatePurchaseOrderRequest extends BaseRequest {
  @IsUUID()
  @IsNotEmpty()
  vendorId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items!: PurchaseOrderItemDto[];

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

export class UpdatePurchaseOrderStatusRequest extends BaseRequest {
  @IsEnum(PurchaseOrderStatus)
  status!: PurchaseOrderStatus;

  @IsString()
  @IsOptional()
  approvedBy?: string;
}

export class PurchaseOrderResponse {
  id!: string;
  tenantId!: string;
  vendorId!: string;
  status!: PurchaseOrderStatus;
  items!: PurchaseOrderItemDto[];
  totalCost!: number;
  createdBy!: string;
  createdAt!: Date;
  approvedBy?: string;
  approvedAt?: Date;
  expectedDeliveryDate?: Date;
  notes?: string;
}
