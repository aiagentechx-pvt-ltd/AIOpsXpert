import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('spare_parts')
export class SparePartEntity extends BaseTenantEntity {
  @Column()
  name!: string;

  @Column({ name: 'part_number' })
  @Index()
  partNumber!: string;

  @Column()
  category!: string;

  @Column({ name: 'site_id', type: 'uuid' })
  @Index()
  siteId!: string;

  @Column({ name: 'current_stock', type: 'numeric', default: 0 })
  currentStock!: number;

  @Column({ name: 'min_stock', type: 'numeric', default: 0 })
  minStock!: number;

  @Column({ name: 'max_stock', type: 'numeric', default: 0 })
  maxStock!: number;

  @Column({ name: 'unit_cost', type: 'numeric', default: 0 })
  unitCost!: number;

  @Column({ name: 'unit_of_measure' })
  unitOfMeasure!: string;

  @Column({ name: 'reorder_point', type: 'numeric', default: 0 })
  reorderPoint!: number;

  @Column({ name: 'lead_time_days', type: 'int', default: 0 })
  leadTimeDays!: number;

  @Column({ name: 'preferred_vendor_id', nullable: true, type: 'uuid' })
  preferredVendorId?: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
