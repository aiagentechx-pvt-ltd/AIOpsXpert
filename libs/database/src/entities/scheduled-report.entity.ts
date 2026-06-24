import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { ReportSchedule, ReportFormat } from '@aiopsxpert/domain';

@Entity('scheduled_reports')
export class ScheduledReportEntity extends BaseTenantEntity {
  @Column({ name: 'report_definition_id', type: 'uuid' })
  @Index()
  reportDefinitionId!: string;

  @Column({ type: 'enum', enum: ReportSchedule })
  schedule!: ReportSchedule;

  @Column({ type: 'jsonb' })
  recipients!: string[];

  @Column({ type: 'enum', enum: ReportFormat })
  format!: ReportFormat;

  @Column({ name: 'last_sent_at', nullable: true, type: 'timestamp' })
  lastSentAt?: Date;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
