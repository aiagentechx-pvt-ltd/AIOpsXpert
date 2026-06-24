import { IsString, IsNotEmpty, IsUUID, IsOptional, IsDateString, IsBoolean, IsEnum } from 'class-validator';
import { BaseRequest } from '../index';
import { DowntimeCauseCategory } from '@aiopsxpert/domain';

export class LogDowntimeRequest extends BaseRequest {
  @IsUUID()
  @IsNotEmpty()
  assetId!: string;

  @IsDateString()
  @IsNotEmpty()
  startedAt!: string;

  @IsDateString()
  @IsOptional()
  endedAt?: string;

  @IsEnum(DowntimeCauseCategory)
  @IsNotEmpty()
  causeCategory!: DowntimeCauseCategory;

  @IsString()
  @IsNotEmpty()
  reportedBy!: string;

  @IsString()
  @IsOptional()
  impactDescription?: string;

  @IsBoolean()
  @IsOptional()
  isPlanned?: boolean;

  @IsBoolean()
  @IsOptional()
  createWorkOrder?: boolean;
}

export class DowntimeRecordResponse {
  id!: string;
  assetId!: string;
  workOrderId?: string;
  startedAt!: Date;
  endedAt?: Date;
  durationMinutes?: number;
  causeCategory!: DowntimeCauseCategory;
  reportedBy!: string;
  reportedAt!: Date;
  impactDescription?: string;
  isPlanned!: boolean;
}
