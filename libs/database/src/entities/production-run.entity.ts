import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('production_runs')
export class ProductionRunEntity extends BaseTenantEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  @Index()
  assetId!: string;

  @Column({ name: 'site_id', type: 'uuid' })
  @Index()
  siteId!: string;

  @Column({ name: 'start_time', type: 'timestamp' })
  startTime!: Date;

  @Column({ name: 'end_time', type: 'timestamp', nullable: true })
  endTime?: Date;

  @Column({ name: 'shift_id', nullable: true })
  shiftId?: string;

  @Column({ name: 'operator_id', nullable: true })
  operatorId?: string;

  @Column({ name: 'planned_production_time_minutes', type: 'int' })
  plannedProductionTimeMinutes!: number;

  @Column({ name: 'ideal_cycle_time_seconds', type: 'numeric' })
  idealCycleTimeSeconds!: number;

  @Column({ name: 'total_pieces_produced', type: 'int', default: 0 })
  totalPiecesProduced!: number;

  @Column({ name: 'good_pieces_produced', type: 'int', default: 0 })
  goodPiecesProduced!: number;

  @Column({ name: 'scrap_pieces_produced', type: 'int', default: 0 })
  scrapPiecesProduced!: number;

  @Column({ type: 'varchar', length: 20, default: 'running' })
  status!: 'running' | 'completed' | 'cancelled';

  @Column({ type: 'text', nullable: true })
  remarks?: string;
}
