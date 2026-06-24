import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { WorkOrderPriority } from '@aiopsxpert/domain';

export class CreateIncidentDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(WorkOrderPriority)
  @IsNotEmpty()
  priority!: WorkOrderPriority;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  affectedAssetIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  linkedWorkOrderIds?: string[];

  @IsString()
  @IsOptional()
  linkedEscalationRuleId?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  stakeholderIds?: string[];
}

export class DispatchIncidentDto {
  @IsString()
  @IsNotEmpty()
  commanderId!: string;
}

export class ResolveIncidentDto {
  @IsString()
  @IsNotEmpty()
  resolutionSummary!: string;
}

export class ReviewIncidentDto {
  @IsString()
  @IsNotEmpty()
  postIncidentNotes!: string;
}
