import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { TopologyNodeType } from '@aiopsxpert/domain';

@Entity({ name: 'topology_node' })
@Index('idx_topology_node_tenant_parent', ['tenantId', 'parentId'])
@Index('idx_topology_node_tenant_type', ['tenantId', 'nodeType'])
@Index('idx_topology_node_tenant_path', ['tenantId', 'materializedPath'])
@Index('uq_topology_node_tenant_code', ['tenantId', 'code'], { unique: true, where: '"is_deleted" = false' })
export class TopologyNodeEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId?: string | null;

  @ManyToOne(() => TopologyNodeEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parent_id', foreignKeyConstraintName: 'topology_node_parent_id_fkey' })
  parent?: TopologyNodeEntity;

  @Column({ name: 'node_type', type: 'enum', enum: TopologyNodeType, enumName: 'topology_node_type_enum' })
  nodeType!: TopologyNodeType;

  @Column()
  name!: string;

  @Column({ length: 64 })
  code!: string;

  @Column({ name: 'materialized_path', type: 'text' })
  materializedPath!: string;

  @Column({ type: 'jsonb', default: '{}' })
  attributes!: Record<string, unknown>;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  latitude?: number | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  longitude?: number | null;
}
