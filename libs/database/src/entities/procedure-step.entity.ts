import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('procedure_steps')
export class ProcedureStepEntity extends BaseTenantEntity {
  @Column({ name: 'procedure_id', type: 'uuid' })
  @Index()
  procedureId!: string;

  @Column({ name: 'sequence_order', type: 'int' })
  sequenceOrder!: number;

  @Column()
  title!: string;

  @Column({ type: 'text' })
  instruction!: string;

  @Column({ name: 'photo_urls', type: 'jsonb', default: [] })
  photoUrls!: string[];

  @Column({ name: 'video_url', nullable: true })
  videoUrl?: string;

  @Column({ name: 'warning_text', nullable: true, type: 'text' })
  warningText?: string;

  @Column({ name: 'estimated_minutes', type: 'int', default: 0 })
  estimatedMinutes!: number;

  @Column({ name: 'requires_photo', default: false })
  requiresPhoto!: boolean;

  @Column({ name: 'requires_signoff', default: false })
  requiresSignoff!: boolean;
}
