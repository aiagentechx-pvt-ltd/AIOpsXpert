import { Column, Entity, Index, Unique } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { AiSuggestionStatus, AiSuggestionType } from '@aiopsxpert/domain';

@Entity({ name: 'ai_suggestions' })
@Index('IDX_ai_suggestions_tenant_status', ['tenantId', 'status'])
@Index('IDX_ai_suggestions_tenant_asset', ['tenantId', 'assetId'])
@Index('IDX_ai_suggestions_tenant_proposed', ['tenantId', 'proposedAt'])
@Index('IDX_ai_suggestions_expires', ['expiresAt'], { where: '"status" = \'proposed\'' })
export class AiSuggestionEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'suggestion_type', type: 'varchar', length: 50 })
  suggestionType!: AiSuggestionType;

  @Column({ name: 'source_model_key', type: 'varchar', length: 100 })
  sourceModelKey!: string;

  @Column({ name: 'source_prompt_id', nullable: true })
  sourcePromptId?: string;

  @Column({ type: 'float', default: 0 })
  confidence!: number;

  @Column({ type: 'jsonb' })
  payload!: Record<string, any>;

  @Column({ type: 'varchar', length: 30, default: 'proposed' })
  status!: AiSuggestionStatus;

  @Column({ type: 'text' })
  explanation!: string;

  @Column({ name: 'rollback_policy', nullable: true, type: 'text' })
  rollbackPolicy?: string;

  @Column({ name: 'asset_id', type: 'uuid', nullable: true })
  assetId?: string;

  @Column({ name: 'work_order_id', nullable: true })
  workOrderId?: string;

  @Column({ name: 'proposed_at', type: 'timestamptz' })
  proposedAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt?: Date;

  @Column({ name: 'decided_by', nullable: true })
  decidedBy?: string;

  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt?: Date;

  @Column({ name: 'decision_reason', nullable: true, type: 'text' })
  decisionReason?: string;
}

@Entity({ name: 'ai_suggestion_policies' })
@Unique('UQ_ai_suggestion_policies_type', ['tenantId', 'suggestionType'])
export class AiSuggestionPolicyEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'suggestion_type', type: 'varchar', length: 50 })
  suggestionType!: AiSuggestionType;

  @Column({ name: 'requires_approval', default: true })
  requiresApproval!: boolean;

  @Column({ name: 'min_confidence_for_auto', type: 'float', default: 1.0 })
  minConfidenceForAuto!: number;

  @Column({ name: 'approver_role_type', nullable: true })
  approverRoleType?: string;

  @Column({ name: 'expiry_minutes', type: 'int', default: 1440 })
  expiryMinutes!: number;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
