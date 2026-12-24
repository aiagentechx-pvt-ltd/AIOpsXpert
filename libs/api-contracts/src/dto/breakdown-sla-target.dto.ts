import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { WorkOrderPriority } from '@aiopsxpert/domain';

/** 30 days. */
export const MAX_SLA_TARGET_MINUTES = 30 * 24 * 60;

export class BreakdownSlaTargetInput {
  @IsEnum(WorkOrderPriority)
  priority!: WorkOrderPriority;

  /** Counted from when the breakdown is reported to when work on it starts. */
  @IsInt()
  @Min(1)
  @Max(MAX_SLA_TARGET_MINUTES)
  responseMinutes!: number;

  /** Counted from when work starts to when the breakdown is resolved. */
  @IsInt()
  @Min(1)
  @Max(MAX_SLA_TARGET_MINUTES)
  repairMinutes!: number;

  /** The version the user saw. Required when the priority already has a target; left out for its first one. */
  @IsInt()
  @Min(1)
  @IsOptional()
  expectedVersion?: number;
}

export class SaveBreakdownSlaTargetsRequest {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(Object.values(WorkOrderPriority).length)
  @ArrayUnique((target: BreakdownSlaTargetInput) => target.priority, { message: 'targets must not repeat a priority' })
  // ValidateNested alone accepts an array in place of a target.
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BreakdownSlaTargetInput)
  targets!: BreakdownSlaTargetInput[];
}

export interface BreakdownSlaTargetResponse {
  priority: WorkOrderPriority;
  responseMinutes: number;
  repairMinutes: number;
  version: number;
}
