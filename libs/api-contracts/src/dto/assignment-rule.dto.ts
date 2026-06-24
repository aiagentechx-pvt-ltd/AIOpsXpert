import { IsString, IsNotEmpty, IsBoolean, IsNumber, IsOptional, IsArray, IsEnum, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { BaseRequest } from '../index';
import { AssignmentStrategyType } from '@aiopsxpert/domain';

export class AssignmentRuleConditionsRequest {
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  workOrderTypes?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  workOrderPriorities?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  assetCategoryIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  siteIds?: string[];
}

export class AssignmentRuleStrategyRequest {
  @IsEnum(AssignmentStrategyType)
  @IsNotEmpty()
  type!: AssignmentStrategyType;

  @IsBoolean()
  @IsNotEmpty()
  requireAllMandatorySkills!: boolean;

  @IsBoolean()
  @IsNotEmpty()
  preferHigherProficiency!: boolean;

  @IsBoolean()
  @IsNotEmpty()
  allowCrossSkill!: boolean;

  @IsNumber()
  @IsNotEmpty()
  maxConcurrentTasks!: number;

  @IsBoolean()
  @IsNotEmpty()
  autoAssign!: boolean;
}

export class CreateAssignmentRuleRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsNumber()
  @IsNotEmpty()
  priority!: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ValidateNested()
  @Type(() => AssignmentRuleConditionsRequest)
  @IsNotEmpty()
  conditions!: AssignmentRuleConditionsRequest;

  @ValidateNested()
  @Type(() => AssignmentRuleStrategyRequest)
  @IsNotEmpty()
  strategy!: AssignmentRuleStrategyRequest;
}

export class UpdateAssignmentRuleRequest extends BaseRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsNumber()
  @IsOptional()
  priority?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ValidateNested()
  @Type(() => AssignmentRuleConditionsRequest)
  @IsOptional()
  conditions?: AssignmentRuleConditionsRequest;

  @ValidateNested()
  @Type(() => AssignmentRuleStrategyRequest)
  @IsOptional()
  strategy?: AssignmentRuleStrategyRequest;
}
