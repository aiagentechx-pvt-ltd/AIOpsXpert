import { IsString, IsOptional, IsEnum, IsNotEmpty, IsNumber, IsBoolean, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CalibrationIntervalType, CalibrationResult } from '@aiopsxpert/domain';
import { BaseRequest } from '../index';

export class CreateCalibrationScheduleDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  assetId!: string;

  @IsString()
  @IsOptional()
  componentId?: string;

  @IsEnum(CalibrationIntervalType)
  @IsNotEmpty()
  intervalType!: CalibrationIntervalType;

  @IsNumber()
  @IsNotEmpty()
  intervalValue!: number;

  @IsString()
  @IsNotEmpty()
  standardReference!: string;

  @IsBoolean()
  @IsOptional()
  autoCreateWorkOrder?: boolean;

  @IsString()
  @IsNotEmpty()
  responsibleRole!: string;

  @IsString()
  @IsOptional()
  tolerance?: string;
}

export class UpdateCalibrationScheduleDto extends BaseRequest {
  @IsEnum(CalibrationIntervalType)
  @IsOptional()
  intervalType?: CalibrationIntervalType;

  @IsNumber()
  @IsOptional()
  intervalValue?: number;

  @IsString()
  @IsOptional()
  standardReference?: string;

  @IsBoolean()
  @IsOptional()
  autoCreateWorkOrder?: boolean;

  @IsString()
  @IsOptional()
  responsibleRole?: string;

  @IsString()
  @IsOptional()
  tolerance?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class EnvironmentalConditionsDto {
  @IsNumber()
  @IsOptional()
  temperature?: number;

  @IsNumber()
  @IsOptional()
  humidity?: number;

  @IsNumber()
  @IsOptional()
  pressure?: number;
}

export class RecordCalibrationDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  assetId!: string;

  @IsString()
  @IsOptional()
  scheduleId?: string;

  @IsString()
  @IsOptional()
  workOrderId?: string;

  @IsString()
  @IsNotEmpty()
  calibratedBy!: string;

  @IsString()
  @IsNotEmpty()
  calibratedAt!: string;

  @IsEnum(CalibrationResult)
  @IsNotEmpty()
  result!: CalibrationResult;

  @IsString()
  @IsNotEmpty()
  referenceStandard!: string;

  @IsNumber()
  @IsOptional()
  measuredValue?: number;

  @IsNumber()
  @IsOptional()
  expectedValue?: number;

  @IsNumber()
  @IsOptional()
  tolerance?: number;

  @IsNumber()
  @IsOptional()
  uncertainty?: number;

  @ValidateNested()
  @Type(() => EnvironmentalConditionsDto)
  @IsOptional()
  environmentalConditions?: EnvironmentalConditionsDto;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class IssueCertificateDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  calibrationRecordId!: string;

  @IsString()
  @IsNotEmpty()
  issuedBy!: string;

  @IsString()
  @IsOptional()
  validUntil?: string;

  @IsString()
  @IsOptional()
  documentUrl?: string;
}
