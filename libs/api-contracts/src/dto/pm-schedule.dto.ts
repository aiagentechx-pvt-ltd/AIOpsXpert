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
  ValidateBy,
  ValidateIf,
  Matches,
} from 'class-validator';
import { BaseRequest } from '../base';
import { PmCategory, PmScheduleStatus, WorkOrderPriority, IntervalType } from '@aiopsxpert/domain';

/** Ten years. */
const MAX_SCHEDULE_INTERVAL_DAYS = 3650;
const MAX_INTERVAL_OTHER_TYPES = 1_000_000;
// Counts characters as the database does. `MaxLength` counts some of them less often, such as parts of an emoji.
const SCHEDULE_NAME_PATTERN = /^.{1,255}$/su;

/** The longest interval of a schedule. Without a type it is the one for every type except days. */
export function maxIntervalValue(intervalType?: IntervalType): number {
  return intervalType === IntervalType.Days ? MAX_SCHEDULE_INTERVAL_DAYS : MAX_INTERVAL_OTHER_TYPES;
}

export class CreatePmScheduleRequest extends BaseRequest {
  @IsScheduleName() name!: string;
  @IsString() @IsOptional() description?: string;
  @IsEnum(PmCategory) category!: PmCategory;
  // Loose, like the database: it also stores ids without a UUID version. The same for the other ids of a schedule.
  @IsUUID('loose') assetId!: string;
  @IsArray() @IsOptional() assetIds?: string[];
  @IsUUID('loose') siteId!: string;
  @IsUUID('loose') checklistTemplateId!: string;
  @IsUUID('loose') @IsOptional() procedureId?: string;
  @IsEnum(IntervalType) intervalType!: IntervalType;
  @IsInt() @Min(1) @IsWithinIntervalLimit() intervalValue!: number;
  @IsString() @IsOptional() rrule?: string;
  @IsString() @IsOptional() timezone?: string;
  @IsString() @IsOptional() dualTriggerMode?: 'time_only' | 'meter_only' | 'whichever_first';
  @IsNumber() @IsOptional() estimatedDurationMinutes?: number;
  @IsNumber() @IsOptional() requiredManpower?: number;
  @IsUUID('loose') @IsOptional() assignedPoolId?: string;
  @IsUUID('loose') @IsOptional() assignedVendorId?: string;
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
  @MayBeLeftOut() @IsScheduleName() name?: string;
  @IsString() @IsOptional() description?: string;
  @MayBeLeftOut() @IsEnum(IntervalType) intervalType?: IntervalType;
  // Without the type, the service checks the interval again with the type that is stored.
  @MayBeLeftOut() @IsInt() @Min(1) @IsWithinIntervalLimit() intervalValue?: number;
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

/** Unlike `IsOptional`, it refuses `null`: the database needs a value in the field. */
function MayBeLeftOut(): PropertyDecorator {
  return ValidateIf((_request, value) => value !== undefined);
}

function IsScheduleName(): PropertyDecorator {
  return Matches(SCHEDULE_NAME_PATTERN, { message: '$property must be a text of 1 to 255 characters' });
}

/** Reads the `intervalType` of the same request. */
function IsWithinIntervalLimit(): PropertyDecorator {
  const limitOf = (request?: object) =>
    request instanceof CreatePmScheduleRequest || request instanceof UpdatePmScheduleRequest
      ? maxIntervalValue(request.intervalType)
      : maxIntervalValue();
  return ValidateBy({
    name: 'isWithinIntervalLimit',
    validator: {
      validate: (value, args) => value <= limitOf(args?.object),
      defaultMessage: (args) => `$property must not be greater than ${limitOf(args?.object)}`,
    },
  });
}
