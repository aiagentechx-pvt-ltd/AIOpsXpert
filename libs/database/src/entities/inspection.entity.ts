import { Column, Entity } from 'typeorm';
import { InspectionStatus } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'inspection' })
export class InspectionEntity extends BaseTenantEntity {
  @Column({ name: 'work_order_id' })
  workOrderId!: string;

  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column({ name: 'inspector_id' })
  inspectorId!: string;

  @Column({ type: 'enum', enum: InspectionStatus, default: InspectionStatus.Pending })
  status!: InspectionStatus;

  @Column({ nullable: true })
  remarks?: string;
}

@Entity({ name: 'inspection_item' })
export class InspectionItemEntity extends BaseTenantEntity {
  @Column({ name: 'inspection_id' })
  inspectionId!: string;

  @Column()
  name!: string;

  @Column({ type: 'enum', enum: InspectionStatus, default: InspectionStatus.Pending })
  status!: InspectionStatus;
}
