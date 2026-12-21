import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { JsaStatus, JsaHazard } from '@aiopsxpert/domain';

@Entity('job_safety_analyses')
export class JobSafetyAnalysisEntity extends BaseTenantTimestamptzEntity {
  @Column()
  title!: string;

  @Column({ name: 'work_description', type: 'text' })
  workDescription!: string;

  @Column({ type: 'enum', enum: JsaStatus, enumName: 'jsa_status_enum', default: JsaStatus.Draft })
  status!: JsaStatus;

  @Column({ name: 'linked_work_order_id', nullable: true, type: 'uuid' })
  @Index('idx_jsa_wo')
  linkedWorkOrderId?: string;

  @Column({ name: 'linked_asset_id', nullable: true, type: 'uuid' })
  @Index('idx_jsa_asset')
  linkedAssetId?: string;

  @Column({ name: 'required_ppe', type: 'jsonb', default: [] })
  requiredPpe!: string[];

  @Column({ type: 'jsonb', default: [] })
  hazards!: JsaHazard[];

  @Column({ name: 'approved_by_id', nullable: true, type: 'varchar' })
  approvedById?: string;

  @Column({ name: 'approved_at', nullable: true, type: 'timestamptz' })
  approvedAt?: Date;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamptz' })
  completedAt?: Date;

  @Column({ name: 'created_by_id', type: 'varchar' })
  createdById!: string;
}
