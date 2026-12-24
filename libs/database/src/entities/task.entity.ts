import { Column, Entity, Index, VersionColumn } from 'typeorm';
import { AssignmentStatus, UserRole, WoTaskStatus, WorkOrderType } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'checklist_template' })
export class ChecklistTemplateEntity extends BaseTenantEntity {


  @Column()
  name!: string;

  @Column({ name: 'category_id' })
  categoryId!: string;

  @Column({ name: 'operation_type', type: 'varchar' })
  operationType!: WorkOrderType | 'patrol';
}

@Entity({ name: 'task_template' })
export class TaskTemplateEntity extends BaseTenantEntity {


  @Column({ name: 'checklist_template_id' })
  checklistTemplateId!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ name: 'sla_minutes' })
  slaMinutes!: number;

  @Column({ name: 'assigned_role', type: 'enum', enum: UserRole })
  assignedRole!: UserRole;

  @Column({ name: 'estimated_duration_minutes' })
  estimatedDurationMinutes!: number;

  @Column({ name: 'is_mandatory', default: true })
  isMandatory!: boolean;

  @Column({ name: 'group_id' })
  groupId!: number;

  @Column({ name: 'sequence_order' })
  sequenceOrder!: number;
}

@Entity({ name: 'task_template_dependency' })
export class TaskTemplateDependencyEntity extends BaseTenantEntity {


  @Column({ name: 'task_template_id' })
  taskTemplateId!: string;

  @Column({ name: 'depends_on_task_template_id' })
  dependsOnTaskTemplateId!: string;
}

@Entity({ name: 'wo_task' })
@Index('IDX_wo_task_tenant_work_order', ['tenantId', 'workOrderId'])
export class WoTaskEntity extends BaseTenantEntity {


  @Column({ name: 'work_order_id' })
  workOrderId!: string;

  @Column({ name: 'task_template_id' })
  taskTemplateId!: string;

  @Column({ name: 'asset_id', nullable: true })
  assetId?: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ type: 'enum', enum: WoTaskStatus, default: WoTaskStatus.Assigned })
  status!: WoTaskStatus;

  @Column({ name: 'sla_minutes' })
  slaMinutes!: number;

  @Column({ name: 'assigned_role', type: 'enum', enum: UserRole })
  assignedRole!: UserRole;

  @Column({ name: 'estimated_duration_minutes' })
  estimatedDurationMinutes!: number;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;

  @Column({ name: 'actual_duration', nullable: true })
  actualDuration?: number;

  @Column({ name: 'sla_breached', default: false })
  slaBreached!: boolean;

  @Column({ name: 'is_paused', default: false })
  isPaused!: boolean;

  @Column({ name: 'pause_count', default: 0 })
  pauseCount!: number;

  @Column({ name: 'total_pause_duration_minutes', type: 'int', default: 0 })
  totalPauseDurationMinutes!: number;

  @Column({ name: 'current_pause_started_at', type: 'timestamptz', nullable: true })
  currentPauseStartedAt?: Date;

  @Column({ name: 'pause_reason', nullable: true })
  pauseReason?: string;

  @Column({ name: 'sla_remaining_minutes', type: 'int', nullable: true })
  slaRemainingMinutes?: number;

  @Column({ name: 'photo_urls', type: 'jsonb', nullable: true })
  photoUrls?: string[];

  @Column({ name: 'measurement_value', type: 'numeric', precision: 12, scale: 4, nullable: true })
  measurementValue?: number;

  @Column({ name: 'measurement_unit', nullable: true })
  measurementUnit?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  // Safety Enforcement (LOTO)
  @Column({ name: 'requires_loto', default: false })
  requiresLoto!: boolean;

  @Column({ name: 'loto_status', default: 'pending' }) // 'pending' | 'applied' | 'removed'
  lotoStatus!: string;

  @Column({ name: 'loto_applied_by', nullable: true })
  lotoAppliedBy?: string;

  @Column({ name: 'loto_applied_at', type: 'timestamptz', nullable: true })
  lotoAppliedAt?: Date;
}


@Entity({ name: 'wo_task_assignment' })
@Index('IDX_wo_task_assignment_tenant_task', ['tenantId', 'woTaskId'])
export class WoTaskAssignmentEntity extends BaseTenantEntity {


  @Column({ name: 'wo_task_id' })
  woTaskId!: string;

  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ type: 'enum', enum: UserRole })
  role!: UserRole;

  @Column({ type: 'enum', enum: AssignmentStatus, default: AssignmentStatus.Assigned })
  status!: AssignmentStatus;

  @Column({ name: 'assigned_at', type: 'timestamptz' })
  assignedAt!: Date;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;
}
