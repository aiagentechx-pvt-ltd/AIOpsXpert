import {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsUUID,
  IsNumber,
  IsBoolean,
  IsEnum,
  IsIn,
  MaxLength,
} from 'class-validator';
import { ProcessWorkflowStatus, LineClearanceStatus } from '@aiopsxpert/domain';

// ── Start LC ────────────────────────────────────────────────────────────────

export class StartLineClearanceDto {
  @IsUUID()
  @IsNotEmpty()
  definitionVersionId!: string;

  @IsUUID()
  @IsNotEmpty()
  assetId!: string;

  @IsUUID()
  @IsNotEmpty()
  topologyNodeId!: string;

  @IsUUID()
  @IsOptional()
  batchId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  operatorNotes?: string;

  /** ISO-8601 device timestamp. Forensic only — server overrides trustedOccurredAt. */
  @IsString()
  @IsOptional()
  deviceOccurredAt?: string;
}

// ── Checklist response ───────────────────────────────────────────────────────

export class RespondChecklistItemDto {
  @IsUUID()
  @IsNotEmpty()
  instanceId!: string;

  @IsString()
  @IsNotEmpty()
  stageDefinitionId!: string;

  @IsString()
  @IsNotEmpty()
  itemDefinitionId!: string;

  /** String | boolean | number serialised as string by client. */
  @IsNotEmpty()
  response!: string | boolean | number;

  @IsString()
  @IsOptional()
  deviceOccurredAt?: string;
}

// ── Sign gate ───────────────────────────────────────────────────────────────

export class SignGateDto {
  @IsUUID()
  @IsNotEmpty()
  instanceId!: string;

  @IsString()
  @IsNotEmpty()
  stageDefinitionId!: string;

  @IsString()
  @IsNotEmpty()
  gateDefinitionId!: string;

  /** The challenge event ID from SignatureChallenged event — links the chain. */
  @IsUUID()
  @IsNotEmpty()
  challengeEventId!: string;

  /** Signature method used — tracked in audit chain. */
  @IsIn(['2fa_totp', '2fa_sms', 'password'])
  @IsNotEmpty()
  signatureMethod!: '2fa_totp' | '2fa_sms' | 'password';

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  remarks?: string;

  @IsString()
  @IsOptional()
  deviceOccurredAt?: string;
}

// ── Reject gate ─────────────────────────────────────────────────────────────

export class RejectGateDto {
  @IsUUID()
  @IsNotEmpty()
  instanceId!: string;

  @IsString()
  @IsNotEmpty()
  stageDefinitionId!: string;

  @IsString()
  @IsNotEmpty()
  gateDefinitionId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @IsString()
  @IsOptional()
  deviceOccurredAt?: string;
}

// ── Record evidence ──────────────────────────────────────────────────────────

export class RecordEvidenceDto {
  @IsUUID()
  @IsNotEmpty()
  instanceId!: string;

  @IsString()
  @IsNotEmpty()
  stageDefinitionId!: string;

  @IsString()
  @IsNotEmpty()
  blobKey!: string;

  /** SHA-256 hex digest computed client-side before upload. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  blobSha256!: string;

  @IsString()
  @IsNotEmpty()
  mimeType!: string;

  @IsNumber()
  @IsNotEmpty()
  sizeBytes!: number;

  /** Client-generated UUID for idempotency on retry. */
  @IsUUID()
  @IsNotEmpty()
  idempotencyKey!: string;

  @IsString()
  @IsOptional()
  deviceOccurredAt?: string;
}

// ── Responses ────────────────────────────────────────────────────────────────

export interface LineClearanceInstanceResponse {
  id: string;
  tenantId: string;
  definitionVersionId: string;
  topologyNodeId?: string;
  assetId?: string;
  batchId?: string;
  status: ProcessWorkflowStatus;
  startedBy: string;
  startedAt: string;
  completedAt?: string;
  currentStageId?: string;
  stages: unknown[];
  operatorNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LineClearanceRecordResponse {
  id: string;
  tenantId: string;
  processWorkflowInstanceId: string;
  batchId?: string;
  topologyNodeId?: string;
  assetId?: string;
  status: LineClearanceStatus;
  startedAt: string;
  completedAt?: string;
  operatorUserId: string;
  operatorNotes?: string;
  qaRemarks?: string;
  createdAt: string;
  updatedAt: string;
}
