import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { StageDefinition } from '@aiopsxpert/domain';

@Entity('workflow_definition_versions')
export class WorkflowDefinitionVersionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'definition_id', type: 'uuid' })
  definitionId!: string;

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

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
