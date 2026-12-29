import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsUUID,
  IsBoolean,
  IsEnum,
  IsArray,
  IsInt,
  Min,
  ValidateIf,
} from 'class-validator';
import { BaseRequest } from '../base';
import { PmCategory, PmScheduleStatus, WorkOrderPriority, IntervalType } from '@aiopsxpert/domain';

export class CreatePmScheduleRequest extends BaseRequest {
  @IsString() @IsNotEmpty() name!: string;
  @IsString() @IsOptional() description?: string;
  @IsEnum(PmCategory) category!: PmCategory;
  @IsUUID() @IsNotEmpty() assetId!: string;
  @IsArray() @IsOptional() assetIds?: string[];
  @IsUUID() @IsNotEmpty() siteId!: string;
  @IsUUID() @IsNotEmpty() checklistTemplateId!: string;
  @IsUUID() @IsOptional() procedureId?: string;
  @IsEnum(IntervalType) intervalType!: IntervalType;
  @IsInt() @Min(1) intervalValue!: number;
  @IsString() @IsOptional() rrule?: string;
  @IsString() @IsOptional() timezone?: string;
  @IsString() @IsOptional() dualTriggerMode?: 'time_only' | 'meter_only' | 'whichever_first';
  @IsNumber() @IsOptional() estimatedDurationMinutes?: number;
  @IsNumber() @IsOptional() requiredManpower?: number;
  @IsUUID() @IsOptional() assignedPoolId?: string;
  @IsUUID() @IsOptional() assignedVendorId?: string;
  @IsArray() @IsOptional() skillIds?: string[];
  @IsBoolean() @IsOptional() requiresLoto?: boolean;
  @IsBoolean() @IsOptional() requiresPermit?: boolean;
  @IsString() @IsOptional() safetyInstructions?: string;
  @IsEnum(WorkOrderPriority) @IsOptional() priorityOverride?: WorkOrderPriority;
  @IsBoolean() @IsOptional() autoCreateWorkOrder?: boolean;
  @IsString() @IsOptional() riskClassification?: string;
  @IsString() @IsOptional() departmentTag?: string;
}

export class UpdatePmScheduleRequest extends BaseRequest {
  @IsString() @IsOptional() name?: string;
  @IsString() @IsOptional() description?: string;
  @IsEnum(IntervalType) @IsOptional() intervalType?: IntervalType;
  // A change may leave the interval out. When it is sent, null is refused like any other wrong value.
  @ValidateIf((request: UpdatePmScheduleRequest) => request.intervalValue !== undefined)
  @IsInt()
  @Min(1)
  intervalValue?: number;
  @IsString() @IsOptional() rrule?: string;
  @IsBoolean() @IsOptional() autoCreateWorkOrder?: boolean;
}

export class RecordMeterReadingRequest extends BaseRequest {
  @IsUUID() @IsNotEmpty() assetId!: string;
  @IsNumber() value!: number;
  @IsEnum(IntervalType) meterType!: IntervalType;
}

export class SkipPmRequest extends BaseRequest {
  @IsString() @IsNotEmpty() reason!: string;
}

export class CreateShutdownWindowRequest extends BaseRequest {
  @IsUUID() @IsNotEmpty() siteId!: string;
  @IsString() @IsNotEmpty() name!: string;
  @IsString() @IsNotEmpty() startDate!: string;
  @IsString() @IsNotEmpty() endDate!: string;
  @IsString() @IsOptional() reason?: string;
  @IsBoolean() @IsOptional() isRecurring?: boolean;
}
