import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray, IsNumber, IsBoolean } from 'class-validator';
import { BaseRequest } from '../index';
import { EscalationTriggerCondition, EscalationActionType } from '@aiopsxpert/domain';

export class CreateEscalationRuleRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(EscalationTriggerCondition)
  triggerCondition!: EscalationTriggerCondition;

  @IsNumber()
  delayMinutes!: number;

  @IsString()
  @IsOptional()
  priority?: string;

  @IsEnum(EscalationActionType)
  escalationAction!: EscalationActionType;

  @IsArray()
  @IsString({ each: true })
  notifyUserIds!: string[];
}

export class UpdateEscalationRuleRequest extends BaseRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class EscalationRuleResponse {
  id!: string;
  name!: string;
  triggerCondition!: EscalationTriggerCondition;
  delayMinutes!: number;
  priority?: string;
  escalationAction!: EscalationActionType;
  notifyUserIds!: string[];
  isActive!: boolean;
}
