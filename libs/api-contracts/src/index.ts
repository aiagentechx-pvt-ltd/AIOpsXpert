import { IsString, IsOptional, IsEnum, IsNotEmpty, IsArray, IsNumber, ValidateNested, IsBoolean, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

import { InspectionStatus, JsonObject, UserRole, WorkOrderPriority, WorkOrderType } from '@aiopsxpert/domain';
import { BaseRequest } from './base';

export * from './base';

export class CreateWorkOrderRequest extends BaseRequest {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(WorkOrderType)
  @IsNotEmpty()
  type!: WorkOrderType;

  @IsEnum(WorkOrderPriority)
  @IsNotEmpty()
  priority!: WorkOrderPriority;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  assetIds?: string[];

  @IsString()
  @IsNotEmpty()
  siteId!: string;

  @IsBoolean()
  @IsOptional()
  startAsDraft?: boolean;

  /** Id of a reason from the tenant's breakdown reason list, when the raiser already knows it. */
  @IsUUID()
  @IsOptional()
  breakdownReasonId?: string;
}

export class GenerateTasksRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  checklistCategoryId!: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  assetIds?: string[];

  @IsString()
  @IsOptional()
  assetStrategy?: 'shared' | 'per_asset';
}

export class TransitionTaskRequest extends BaseRequest {
  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsNumber()
  @IsNotEmpty()
  expectedVersion!: number;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsString()
  @IsOptional()
  remarks?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  photoUrls?: string[];

  @IsString()
  @IsOptional()
  actualBreakdownReason?: string;

  /**
   * Id of a reason from the tenant's breakdown reason list. Until the mobile app has the picker,
   * the free-text actualBreakdownReason still satisfies the completion policy on its own.
   */
  @IsUUID()
  @IsOptional()
  breakdownReasonId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PartsConsumedRequest)
  @IsOptional()
  partsConsumed?: PartsConsumedRequest[];
}

export class PartsConsumedRequest {
  @IsString()
  @IsNotEmpty()
  partId!: string;

  @IsNumber()
  @IsNotEmpty()
  quantity!: number;
}

export class AssignTaskRequest extends BaseRequest {
  @IsBoolean()
  @IsOptional()
  supervisorTriggered?: boolean;

  @IsBoolean()
  @IsOptional()
  allowCrossSkill?: boolean;
}

export class ReassignTaskRequest extends BaseRequest {
  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsNumber()
  @IsNotEmpty()
  expectedVersion!: number;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsBoolean()
  @IsOptional()
  supervisorTriggered?: boolean;

  @IsBoolean()
  @IsOptional()
  allowCrossSkill?: boolean;

  @IsString()
  @IsNotEmpty()
  cause!: 'unable_to_fix' | 'sla_risk' | 'not_started';

  @IsString()
  @IsOptional()
  targetUserId?: string;
}

export class BulkReassignTasksRequest extends BaseRequest {
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty()
  taskIds!: string[];

  @IsString()
  @IsNotEmpty()
  targetUserId!: string;

  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class ApproveWorkOrderRequest extends BaseRequest {
  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class RevokeWorkOrderRequest extends BaseRequest {
  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class ReviewWorkOrderRequest extends BaseRequest {
  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsNumber()
  @IsNotEmpty()
  rating!: number;

  @IsString()
  @IsOptional()
  reviewComment?: string;
}

export class ReopenWorkOrderRequest extends BaseRequest {
  @IsOptional()
  @IsString()
  byUserId?: string;

  @IsString()
  @IsNotEmpty()
  reason!: string;
}

export class CreateInspectionRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  workOrderId!: string;

  @IsString()
  @IsNotEmpty()
  assetId!: string;

  @IsString()
  @IsNotEmpty()
  inspectorId!: string;

  @IsEnum(InspectionStatus)
  @IsNotEmpty()
  status!: InspectionStatus;

  @IsString()
  @IsOptional()
  remarks?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InspectionItemRequest)
  items!: InspectionItemRequest[];
}

export class InspectionItemRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(InspectionStatus)
  @IsNotEmpty()
  status!: InspectionStatus;
}

export interface InspectionResponse {
  id: string;
  tenantId: string;
  workOrderId: string;
  assetId: string;
  inspectorId: string;
  status: InspectionStatus;
  remarks?: string;
  items: Array<{
    id: string;
    inspectionId: string;
    name: string;
    status: InspectionStatus;
  }>;
}

export class CreateAssetCategoryRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  industryType!: string;

  @IsEnum(WorkOrderPriority)
  @IsOptional()
  criticalityDefault?: WorkOrderPriority;
}

export interface AssetCategoryResponse {
  id: string;
  tenantId: string;
  name: string;
  industryType: string;
  criticalityDefault: WorkOrderPriority;
}

export interface WorkerLoadView {
  userId: string;
  name: string;
  role: UserRole;
  loadScore: number;
  isIdle: boolean;
}

export interface DashboardResponse {
  metrics: {
    totalAssets: number;
    activeSites: number;
    currentDowntime: string;
    slaCompliance: string;
    activeWorkOrders: number;
    idleWorkers: number;
    slaWarnings: number;
    failedIntegrations: number;
    predictiveRiskCount: number;
    mttrMinutes: number;
    mtbfMinutes: number;
    totalMonthlyAssetCost: number;
  };
  workerLoad: WorkerLoadView[];
  activeWorkOrders: Array<{
    id: string;
    type: WorkOrderType;
    priority: WorkOrderPriority;
    status: string;
    progressPercentage: number;
  }>;
  integrationLogs: Array<{
    id: string;
    systemName?: string;
    eventType: string;
    status: string;
    retryCount: number;
    timestamp: string;
    payload?: JsonObject;
  }>;
}

export * from './dto/asset.dto';
export * from './dto/site.dto';
export * from './dto/workforce.dto';
export * from './dto/designation.dto';
export * from './dto/skill.dto';
export * from './dto/breakdown-reason.dto';
export * from './dto/ai-suggestion.dto';
export * from './dto/breakdown-control-center.dto';
export * from './dto/onboarding-progress.dto';
export * from './dto/breakdown-sla-target.dto';
export * from './dto/payout-account.dto';
export * from './dto/work-request.dto';
export * from './dto/spare-part.dto';
export * from './dto/spare-part-usage.dto';
export * from './dto/purchase-order.dto';
export * from './dto/procedure.dto';
export * from './dto/notification.dto';
export * from './dto/report.dto';
export * from './dto/automation-rule.dto';
export * from './dto/api-key.dto';
export * from './dto/feature-flag.dto';
export * from './dto/oee.dto';
export * from './dto/escalation-rule.dto';
export * from './dto/incident.dto';
export * from './dto/assignment-rule.dto';
export * from './dto/data-import.dto';
export * from './dto/downtime.dto';
export * from './dto/pm-schedule.dto';
export * from './dto/invoice.dto';
export * from './dto/payment.dto';
export * from './dto/wo-type-policy.dto';
export * from './dto/calibration.dto';
export * from './dto/ehs.dto';
export * from './dto/line-clearance.dto';
export * from './dto/material.dto';
export * from './dto/warehouse.dto';

export interface UploadFileResponse {
  url: string;
  key: string;
  mimeType: string;
  size: number;
}
