import {
  IsString,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsBoolean,
  ValidateNested,
  IsInt,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CalibrationIntervalType, CalibrationResult } from '@aiopsxpert/domain';
import { BaseRequest } from '../base';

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

  @IsInt()
  @Min(1)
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

  // A change may leave the interval out. When it is sent, null is refused like any other wrong value.
  @ValidateIf((request: UpdateCalibrationScheduleDto) => request.intervalValue !== undefined)
  @IsInt()
  @Min(1)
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
