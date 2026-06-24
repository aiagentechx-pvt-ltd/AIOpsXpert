import { IsString, IsNotEmpty, IsOptional, IsNumber, IsUUID, IsBoolean } from 'class-validator';
import { BaseRequest } from '../index';

export class CreateSparePartRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  partNumber!: string;

  @IsString()
  @IsNotEmpty()
  category!: string;

  @IsUUID()
  @IsNotEmpty()
  siteId!: string;

  @IsNumber()
  @IsOptional()
  minStock?: number;

  @IsNumber()
  @IsOptional()
  maxStock?: number;

  @IsNumber()
  unitCost!: number;

  @IsString()
  @IsNotEmpty()
  unitOfMeasure!: string;

  @IsNumber()
  @IsOptional()
  reorderPoint?: number;

  @IsNumber()
  @IsOptional()
  leadTimeDays?: number;

  @IsUUID()
  @IsOptional()
  preferredVendorId?: string;
}

export class AdjustStockRequest extends BaseRequest {
  @IsNumber()
  quantityDelta!: number;

  @IsString()
  @IsNotEmpty()
  reason!: string;
}

export class SparePartResponse {
  id!: string;
  tenantId!: string;
  name!: string;
  partNumber!: string;
  category!: string;
  siteId!: string;
  currentStock!: number;
  minStock!: number;
  maxStock!: number;
  unitCost!: number;
  unitOfMeasure!: string;
  reorderPoint!: number;
  leadTimeDays!: number;
  preferredVendorId?: string;
  isActive!: boolean;
}
