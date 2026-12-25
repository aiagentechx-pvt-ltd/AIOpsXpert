import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

@Entity('workflow_definitions')
@Unique('workflow_definitions_tenant_id_code_key', ['tenantId', 'code'])
@Index('idx_wfdef_tenant', ['tenantId'])
@Index('idx_wfdef_active', ['tenantId', 'isActive'])
export class WorkflowDefinitionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column()
  code!: string;

  @Column()
  name!: string;

  @Column()
  category!: string;

  @Column({ nullable: true, type: 'text' })
  description?: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @Column({ name: 'created_by' })
  createdBy!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
