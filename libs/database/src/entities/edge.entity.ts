import { Column, Entity, Index, VersionColumn } from 'typeorm';
import { EdgeSyncStatus } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'edge_event' })
export class EdgeEventEntity extends BaseTenantEntity {


  @Column({ name: 'device_id' })
  deviceId!: string;

  @Column({ type: 'jsonb', default: {} })
  payload!: Record<string, unknown>;

  @Column({ name: 'sync_status', type: 'enum', enum: EdgeSyncStatus, default: EdgeSyncStatus.Pending })
  syncStatus!: EdgeSyncStatus;
}
