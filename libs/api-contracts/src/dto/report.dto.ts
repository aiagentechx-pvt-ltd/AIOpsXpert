import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray, IsObject, IsBoolean } from 'class-validator';
import { BaseRequest } from '../index';
import { ReportType, ReportSchedule, ReportFormat, JsonObject } from '@aiopsxpert/domain';

export class CreateReportDefinitionRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(ReportType)
  type!: ReportType;

  @IsObject()
  config!: Record<string, any>;

  @IsBoolean()
  @IsOptional()
  isShared?: boolean;

  @IsObject()
  @IsOptional()
  layout?: Record<string, any>;

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

export class CreateScheduledReportRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  reportDefinitionId!: string;

  @IsEnum(ReportSchedule)
  schedule!: ReportSchedule;

  @IsArray()
  @IsString({ each: true })
  recipients!: string[];

  @IsEnum(ReportFormat)
  format!: ReportFormat;
}

export class ReportDefinitionResponse {
  id!: string;
  name!: string;
  type!: ReportType;
  config!: Record<string, any>;
  isShared!: boolean;
  layout?: Record<string, any>;
  createdBy!: string;
}
