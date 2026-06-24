import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  EhsIncidentSeverity,
  EhsIncidentStatus,
  JsaRiskLevel,
  JsaStatus,
  NearMissCategory,
  SafetyChecklistStatus,
} from '@aiopsxpert/domain';

// ─── EHS Incident Report ─────────────────────────────────────────────────────

export class CreateEhsIncidentReportDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() description!: string;
  @IsEnum(EhsIncidentSeverity) severity!: EhsIncidentSeverity;
  @IsDateString() incidentAt!: string;
  @IsString() @IsOptional() locationSiteId?: string;
  @IsString() @IsOptional() locationDescription?: string;
  @IsNumber() @IsOptional() latitude?: number;
  @IsNumber() @IsOptional() longitude?: number;
  @IsArray() @IsString({ each: true }) @IsOptional() involvedPersonIds?: string[];
  @IsArray() @IsString({ each: true }) @IsOptional() affectedAssetIds?: string[];
  @IsString() @IsOptional() linkedWorkOrderId?: string;
  @IsArray() @IsString({ each: true }) @IsOptional() photoUrls?: string[];
  @IsString() @IsOptional() factoryActSection?: string;
}

export class UpdateEhsIncidentReportDto {
  @IsEnum(EhsIncidentStatus) @IsOptional() status?: EhsIncidentStatus;
  @IsString() @IsOptional() rootCause?: string;
  @IsString() @IsOptional() correctiveActions?: string;
  @IsString() @IsOptional() investigatedById?: string;
}

// ─── Near-Miss Report ────────────────────────────────────────────────────────

export class CreateNearMissReportDto {
  @IsString() @IsNotEmpty() description!: string;
  @IsEnum(NearMissCategory) category!: NearMissCategory;
  @IsDateString() incidentAt!: string;
  @IsString() @IsOptional() locationSiteId?: string;
  @IsString() @IsOptional() locationDescription?: string;
  @IsNumber() @IsOptional() latitude?: number;
  @IsNumber() @IsOptional() longitude?: number;
  @IsArray() @IsString({ each: true }) @IsOptional() affectedAssetIds?: string[];
  @IsArray() @IsString({ each: true }) @IsOptional() photoUrls?: string[];
  @IsString() @IsNotEmpty() immediateAction!: string;
}

// ─── Job Safety Analysis ─────────────────────────────────────────────────────

export class JsaHazardDto {
  @IsString() @IsNotEmpty() jobStep!: string;
  @IsString() @IsNotEmpty() potentialHazard!: string;
  @IsEnum(JsaRiskLevel) riskLevel!: JsaRiskLevel;
  @IsString() @IsNotEmpty() controlMeasure!: string;
  @IsString() @IsOptional() responsiblePersonId?: string;
}

export class CreateJobSafetyAnalysisDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() workDescription!: string;
  @IsString() @IsOptional() linkedWorkOrderId?: string;
  @IsString() @IsOptional() linkedAssetId?: string;
  @IsArray() @IsString({ each: true }) @IsOptional() requiredPpe?: string[];
  @IsArray() @ValidateNested({ each: true }) @Type(() => JsaHazardDto) @IsOptional() hazards?: JsaHazardDto[];
}

export class UpdateJsaStatusDto {
  @IsEnum(JsaStatus) status!: JsaStatus;
}

// ─── Safety Checklist ────────────────────────────────────────────────────────

export class SafetyChecklistItemDto {
  @IsString() @IsNotEmpty() question!: string;
  @IsOptional() answer?: 'yes' | 'no' | 'na';
  @IsString() @IsOptional() notes?: string;
  @IsArray() @IsString({ each: true }) @IsOptional() photoUrls?: string[];
}

export class CreateSafetyChecklistDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsOptional() siteId?: string;
  @IsDateString() @IsOptional() scheduledAt?: string;
  @IsString() @IsOptional() assignedToId?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => SafetyChecklistItemDto) @IsOptional() items?: SafetyChecklistItemDto[];
  @IsString() @IsOptional() linkedTemplateId?: string;
  @IsString() @IsOptional() factoryActSection?: string;
}

export class CompleteChecklistItemDto {
  @IsString() @IsNotEmpty() itemId!: string;
  @IsNotEmpty() answer!: 'yes' | 'no' | 'na';
  @IsString() @IsOptional() notes?: string;
  @IsArray() @IsString({ each: true }) @IsOptional() photoUrls?: string[];
}

export class UpdateSafetyChecklistStatusDto {
  @IsEnum(SafetyChecklistStatus) status!: SafetyChecklistStatus;
}
