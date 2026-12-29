import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID, IsArray } from 'class-validator';
import { BaseRequest } from '../base';
import { WorkRequestStatus, WorkRequestCategory } from '@aiopsxpert/domain';

export class CreateWorkRequestRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsString()
  @IsNotEmpty()
  requestedBy!: string;

  @IsEnum(['low', 'medium', 'high'])
  priority!: 'low' | 'medium' | 'high';

  @IsUUID('loose')
  @IsOptional()
  assetId?: string;

  // Loose, like the database: it also stores ids without a UUID version.
  @IsUUID('loose')
  @IsNotEmpty()
  siteId!: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  photoUrls?: string[];

  @IsEnum(WorkRequestCategory)
  category!: WorkRequestCategory;
}

export class UpdateWorkRequestStatusRequest extends BaseRequest {
  @IsEnum(WorkRequestStatus)
  status!: WorkRequestStatus;

  @IsString()
  @IsOptional()
  rejectedReason?: string;

  @IsString()
  @IsNotEmpty()
  respondedBy!: string;
}

export class WorkRequestResponse {
  id!: string;
  tenantId!: string;
  title!: string;
  description!: string;
  requestedBy!: string;
  requestedAt!: Date;
  priority!: string;
  status!: WorkRequestStatus;
  assetId?: string;
  siteId!: string;
  photoUrls!: string[];
  category!: WorkRequestCategory;
  convertedWorkOrderId?: string;
  rejectedReason?: string;
  respondedAt?: Date;
  respondedBy?: string;
}
