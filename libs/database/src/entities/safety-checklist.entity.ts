import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { SafetyChecklistStatus, SafetyChecklistItem } from '@aiopsxpert/domain';

@Entity('safety_checklists')
@Index('idx_safety_checklist_scheduled', ['scheduledAt'])
export class SafetyChecklistEntity extends BaseTenantTimestamptzEntity {
  @Column()
  title!: string;

  @Column({
    type: 'enum',
    enum: SafetyChecklistStatus,
    enumName: 'safety_checklist_status_enum',
    default: SafetyChecklistStatus.Pending,
  })
  status!: SafetyChecklistStatus;

  @Column({ name: 'site_id', nullable: true, type: 'uuid' })
  @Index('idx_safety_checklist_site')
  siteId?: string;

  @Column({ name: 'scheduled_at', nullable: true, type: 'timestamptz' })
  scheduledAt?: Date;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamptz' })
  completedAt?: Date;

  @Column({ name: 'assigned_to_id', nullable: true, type: 'varchar' })
  assignedToId?: string;

  @Column({ type: 'jsonb', default: [] })
  items!: SafetyChecklistItem[];

  @Column({ name: 'linked_template_id', nullable: true, type: 'uuid' })
  linkedTemplateId?: string;

  @Column({ name: 'factory_act_section', nullable: true, type: 'varchar' })
  factoryActSection?: string;
}
