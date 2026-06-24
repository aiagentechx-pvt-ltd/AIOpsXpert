import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID, IsArray, IsNumber, ValidateNested, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { BaseRequest } from '../index';
import { ProcedureStatus, ProcedureCategory } from '@aiopsxpert/domain';

export class CreateProcedureStepRequest {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  instruction!: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  photoUrls?: string[];

  @IsString()
  @IsOptional()
  videoUrl?: string;

  @IsString()
  @IsOptional()
  warningText?: string;

  @IsNumber()
  @IsOptional()
  estimatedMinutes?: number;

  @IsBoolean()
  @IsOptional()
  requiresPhoto?: boolean;

  @IsBoolean()
  @IsOptional()
  requiresSignoff?: boolean;
}

export class CreateProcedureRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsEnum(ProcedureCategory)
  category!: ProcedureCategory;

  @IsUUID()
  @IsOptional()
  assetCategoryId?: string;

  @IsNumber()
  @IsOptional()
  estimatedDurationMinutes?: number;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  requiredTools?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  safetyWarnings?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProcedureStepRequest)
  @IsOptional()
  steps?: CreateProcedureStepRequest[];

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

export class ProcedureResponse {
  id!: string;
  tenantId!: string;
  title!: string;
  description!: string;
  category!: ProcedureCategory;
  assetCategoryId?: string;
  version!: number;
  status!: ProcedureStatus;
  createdBy!: string;
  createdAt!: Date;
  publishedAt?: Date;
  estimatedDurationMinutes!: number;
  requiredTools!: string[];
  safetyWarnings!: string[];
  tags!: string[];
}

export class ProcedureStepResponse {
  id!: string;
  procedureId!: string;
  sequenceOrder!: number;
  title!: string;
  instruction!: string;
  photoUrls!: string[];
  videoUrl?: string;
  warningText?: string;
  estimatedMinutes!: number;
  requiresPhoto!: boolean;
  requiresSignoff!: boolean;
}
