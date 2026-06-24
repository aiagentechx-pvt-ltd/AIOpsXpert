import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('spare_part_usage')
export class SparePartUsageEntity extends BaseTenantEntity {
  @Column({ name: 'wo_task_id', type: 'uuid' })
  @Index()
  woTaskId!: string;

  @Column({ name: 'spare_part_id', type: 'uuid' })
  @Index()
  sparePartId!: string;

  @Column({ type: 'numeric' })
  quantity!: number;

  @Column({ name: 'unit_cost_at_time_of_use', type: 'numeric' })
  unitCostAtTimeOfUse!: number;

  @Column({ name: 'total_cost', type: 'numeric' })
  totalCost!: number;

  @Column({ name: 'used_by' })
  usedBy!: string;

  @Column({ name: 'used_at', type: 'timestamp' })
  usedAt!: Date;
}
