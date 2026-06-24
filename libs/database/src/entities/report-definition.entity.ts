import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { ReportType, JsonObject } from '@aiopsxpert/domain';

@Entity('report_definitions')
export class ReportDefinitionEntity extends BaseTenantEntity {
  @Column()
  name!: string;

  @Column({ type: 'enum', enum: ReportType })
  type!: ReportType;

  @Column({ type: 'jsonb' })
  config!: JsonObject;

  @Column({ name: 'is_shared', default: false })
  isShared!: boolean;

  @Column({ type: 'jsonb', nullable: true })
  layout?: JsonObject;
}
