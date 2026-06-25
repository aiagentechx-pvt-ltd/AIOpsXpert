import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray, IsObject, IsBoolean } from 'class-validator';
import { BaseRequest } from '../base';
import { AutomationTriggerEvent } from '@aiopsxpert/domain';
import type { AutomationCondition, AutomationAction } from '@aiopsxpert/domain';

export class CreateAutomationRuleRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(AutomationTriggerEvent)
  triggerEvent!: AutomationTriggerEvent;

  @IsArray()
  conditions!: AutomationCondition[];

  @IsArray()
  actions!: AutomationAction[];

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

export class UpdateAutomationRuleRequest extends BaseRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsArray()
  @IsOptional()
  conditions?: AutomationCondition[];

  @IsArray()
  @IsOptional()
  actions?: AutomationAction[];
}

export class AutomationRuleResponse {
  id!: string;
  name!: string;
  isActive!: boolean;
  triggerEvent!: AutomationTriggerEvent;
  conditions!: AutomationCondition[];
  actions!: AutomationAction[];
  executionCount!: number;
  lastExecutedAt?: Date;
}
