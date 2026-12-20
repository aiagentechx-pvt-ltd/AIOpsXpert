import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { ProcedureStatus, ProcedureCategory } from '@aiopsxpert/domain';

@Entity('procedures')
export class ProcedureEntity extends BaseTenantEntity {
  @Column()
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'enum', enum: ProcedureCategory })
  category!: ProcedureCategory;

  @Column({ name: 'asset_category_id', nullable: true, type: 'uuid' })
  @Index()
  assetCategoryId?: string;

  @Column({ name: 'sop_version', type: 'int', default: 1 })
  sopVersion!: number;

  @Column({ type: 'enum', enum: ProcedureStatus, default: ProcedureStatus.Draft })
  status!: ProcedureStatus;

  @Column({ name: 'published_at', nullable: true, type: 'timestamp' })
  publishedAt?: Date;

  @Column({ name: 'estimated_duration_minutes', type: 'int', default: 0 })
  estimatedDurationMinutes!: number;

  @Column({ name: 'required_tools', type: 'jsonb', default: [] })
  requiredTools!: string[];

  @Column({ name: 'safety_warnings', type: 'jsonb', default: [] })
  safetyWarnings!: string[];

  @Column({ type: 'jsonb', default: [] })
  tags!: string[];

  @Column({ name: 'deviation_count', type: 'int', default: 0 })
  deviationCount!: number;

  @Column({ name: 'last_deviation_at', type: 'timestamptz', nullable: true })
  lastDeviationAt?: Date;

  @Column({ name: 'linked_capa_ids', type: 'jsonb', default: [] })
  linkedCapaIds!: string[];
}
