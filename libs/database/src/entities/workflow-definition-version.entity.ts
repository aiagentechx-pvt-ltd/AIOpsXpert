import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { StageDefinition } from '@aiopsxpert/domain';
import { WorkflowDefinitionEntity } from './workflow-definition.entity';

@Entity('workflow_definition_versions')
// PostgreSQL shortened this generated name to 63 characters: "versio" is not a typo.
@Unique('workflow_definition_versions_tenant_id_definition_id_versio_key', ['tenantId', 'definitionId', 'versionNumber'])
@Index('idx_wfdefver_definition', ['tenantId', 'definitionId'])
@Index('idx_wfdefver_active', ['tenantId', 'definitionId', 'frozenAt'], { where: 'frozen_at IS NOT NULL' })
export class WorkflowDefinitionVersionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'definition_id', type: 'uuid' })
  definitionId!: string;

  @ManyToOne(() => WorkflowDefinitionEntity)
  @JoinColumn({ name: 'definition_id', foreignKeyConstraintName: 'workflow_definition_versions_definition_id_fkey' })
  definition?: WorkflowDefinitionEntity;

  @Column({ name: 'version_number', type: 'int' })
  versionNumber!: number;

  @Column({ name: 'display_name' })
  displayName!: string;

  @Column({ type: 'jsonb', default: [] })
  stages!: StageDefinition[];

  @Column({ name: 'frozen_at', nullable: true, type: 'timestamptz' })
  frozenAt?: Date;

  @Column({ name: 'frozen_by', nullable: true })
  frozenBy?: string;

  @Column({ name: 'created_by' })
  createdBy!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
