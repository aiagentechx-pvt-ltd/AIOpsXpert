import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { TopologyNodeType } from '@aiopsxpert/domain';

@Entity({ name: 'topology_node' })
@Index(['tenantId', 'parentId'])
@Index(['tenantId', 'nodeType'])
@Index(['tenantId', 'materializedPath'])
@Index(['tenantId', 'code'], { unique: true })
export class TopologyNodeEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId?: string | null;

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
