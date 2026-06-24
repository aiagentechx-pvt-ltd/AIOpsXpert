import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('oee_records')
export class OeeRecordEntity extends BaseTenantEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  @Index()
  assetId!: string;

  @Column({ name: 'site_id', type: 'uuid' })
  @Index()
  siteId!: string;

  @Column({ type: 'date' })
  date!: Date;

  @Column({ name: 'shift_id', nullable: true })
  shiftId?: string;

  @Column({ name: 'planned_production_time', type: 'numeric' })
  plannedProductionTime!: number;

  @Column({ name: 'actual_run_time', type: 'numeric' })
  actualRunTime!: number;

  @Column({ name: 'ideal_cycle_time', type: 'numeric' })
  idealCycleTime!: number;

  @Column({ name: 'total_pieces', type: 'int' })
  totalPieces!: number;

  @Column({ name: 'good_pieces', type: 'int' })
  goodPieces!: number;

  @Column({ type: 'numeric' })
  availability!: number;

  @Column({ type: 'numeric' })
  performance!: number;

  @Column({ type: 'numeric' })
  quality!: number;

  @Column({ type: 'numeric' })
  oee!: number;
}
