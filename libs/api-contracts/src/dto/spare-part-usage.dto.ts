import { IsNumber, IsNotEmpty, IsUUID, IsString } from 'class-validator';
import { BaseRequest } from '../index';

export class LogPartUsageRequest extends BaseRequest {
  @IsUUID()
  @IsNotEmpty()
  woTaskId!: string;

  @IsUUID()
  @IsNotEmpty()
  sparePartId!: string;

  @IsNumber()
  quantity!: number;

  @IsString()
  @IsNotEmpty()
  usedBy!: string;
}

export class SparePartUsageResponse {
  id!: string;
  tenantId!: string;
  woTaskId!: string;
  sparePartId!: string;
  quantity!: number;
  unitCostAtTimeOfUse!: number;
  totalCost!: number;
  usedBy!: string;
  usedAt!: Date;
}
