import { Entity, Column, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { IntervalType, WorkOrderPriority, PmCategory, PmScheduleStatus, PmRevision, PmRequiredPart } from '@aiopsxpert/domain';

@Entity('maintenance_schedules')
export class MaintenanceScheduleEntity extends BaseTenantEntity {
  @Column({ type: 'varchar', length: 50 })
  code!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({
    type: 'enum',
    enum: PmCategory
  })
  category!: PmCategory;

  @Index()
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'asset_ids', type: 'jsonb', nullable: true })
  assetIds?: string[];

  @Index()
  @Column({ name: 'site_id', type: 'uuid' })
  siteId!: string;

  @Column({ name: 'checklist_template_id', type: 'uuid' })
  checklistTemplateId!: string;

  @Column({ name: 'procedure_id', type: 'uuid', nullable: true })
  procedureId?: string;

  @Column({
    name: 'interval_type',
    type: 'enum',
    enum: IntervalType
  })
  intervalType!: IntervalType;

  @Column({ name: 'interval_value' })
  intervalValue!: number;

  @Column({ type: 'varchar', nullable: true })
  rrule?: string;

  @Column({ type: 'varchar', length: 50 })
  timezone!: string;

  @Column({ name: 'last_executed_date', type: 'timestamptz', nullable: true })
  lastExecutedDate?: Date;

  @Column({ name: 'last_executed_odometer', type: 'float', nullable: true })
  lastExecutedOdometer?: number;

  @Column({ name: 'last_executed_runtime_hours', type: 'float', nullable: true })
  lastExecutedRuntimeHours?: number;

  @Column({ name: 'next_due_date', type: 'timestamptz', nullable: true })
  nextDueDate?: Date;

  @Column({ name: 'next_due_odometer', type: 'float', nullable: true })
  nextDueOdometer?: number;

  @Column({ name: 'next_due_runtime_hours', type: 'float', nullable: true })
  nextDueRuntimeHours?: number;

  @Column({ name: 'dual_trigger_mode', type: 'varchar', length: 50, default: 'time_only' })
  dualTriggerMode!: 'time_only' | 'meter_only' | 'whichever_first';

  @Column({ name: 'estimated_duration_minutes', type: 'int', nullable: true })
  estimatedDurationMinutes?: number;

  @Column({ name: 'required_manpower', type: 'int', nullable: true })
  requiredManpower?: number;

  @Column({ name: 'assigned_pool_id', type: 'uuid', nullable: true })
  assignedPoolId?: string;

  @Column({ name: 'assigned_vendor_id', type: 'uuid', nullable: true })
  assignedVendorId?: string;

  @Column({ name: 'skill_ids', type: 'jsonb', nullable: true })
  skillIds?: string[];

  @Column({ name: 'required_parts', type: 'jsonb', nullable: true })
  requiredParts?: PmRequiredPart[];

  @Column({ name: 'requires_loto', default: false })
  requiresLoto!: boolean;

  @Column({ name: 'requires_permit', default: false })
  requiresPermit!: boolean;

  @Column({ name: 'safety_instructions', type: 'text', nullable: true })
  safetyInstructions?: string;

  @Column({
    type: 'enum',
    enum: PmScheduleStatus,
    default: PmScheduleStatus.Draft
  })
  status!: PmScheduleStatus;

  @Column({
    name: 'priority_override',
    type: 'enum',
    enum: WorkOrderPriority,
    nullable: true
  })
  priorityOverride?: WorkOrderPriority;

  @Column({ name: 'auto_create_work_order', default: true })
  autoCreateWorkOrder!: boolean;

  @Column({ name: 'risk_classification', type: 'varchar', length: 50, nullable: true })
  riskClassification?: 'low' | 'medium' | 'high' | 'critical';

  @Column({ name: 'department_tag', type: 'varchar', length: 100, nullable: true })
  departmentTag?: string;

  @Column({ name: 'attachment_urls', type: 'jsonb', nullable: true })
  attachmentUrls?: string[];

  @Column({ name: 'revision_history', type: 'jsonb', nullable: true })
  revisionHistory?: PmRevision[];

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
