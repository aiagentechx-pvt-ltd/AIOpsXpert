import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  CaptureMethod,
  LocationTagType,
  QualityStatus,
  StockLotStatus,
  StockMovementType,
  WarehouseType,
} from '@aiopsxpert/domain';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { BatchEntity } from './batch.entity';
import { MaterialMasterEntity, MaterialVariantEntity } from './material.entity';

@Entity({ name: 'warehouse_location' })
@Index('uq_warehouse_location_tenant_code', ['tenantId', 'code'], { unique: true, where: '"is_deleted" = false' })
@Index('uq_warehouse_location_tenant_tag', ['tenantId', 'locationTagValue'], {
  unique: true,
  where: '"location_tag_value" IS NOT NULL',
})
@Index('idx_warehouse_location_tenant_node', ['tenantId', 'topologyNodeId'])
export class WarehouseLocationEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'topology_node_id', type: 'uuid' })
  topologyNodeId!: string;

  @Column()
  code!: string;

  @Column()
  name!: string;

  @Column({ name: 'capacity_units', type: 'numeric', nullable: true })
  capacityUnits?: number;

  @Column({ name: 'location_tag_value', nullable: true })
  locationTagValue?: string;

  @Column({
    name: 'location_tag_type',
    type: 'enum',
    enum: ['qr', 'barcode', 'rfid', 'nfc'],
    enumName: 'location_tag_type_enum',
    nullable: true,
  })
  locationTagType?: LocationTagType;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}

@Entity({ name: 'stock_lot' })
@Index('idx_stock_lot_tenant_material', ['tenantId', 'materialId', 'materialVariantId'])
@Index('idx_stock_lot_tenant_location', ['tenantId', 'warehouseLocationId'])
@Index('idx_stock_lot_tenant_quality', ['tenantId', 'qualityStatus'])
@Index('uq_stock_lot_tenant_rfid', ['tenantId', 'rfidTagId'], { unique: true, where: '"rfid_tag_id" IS NOT NULL' })
@Index('uq_stock_lot_tenant_nfc', ['tenantId', 'nfcTagId'], { unique: true, where: '"nfc_tag_id" IS NOT NULL' })
@Index('uq_stock_lot_tenant_serialized', ['tenantId', 'serializedCode'], {
  unique: true,
  where: '"serialized_code" IS NOT NULL',
})
export class StockLotEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialMasterEntity)
  @JoinColumn({ name: 'material_id', foreignKeyConstraintName: 'stock_lot_material_id_fkey' })
  material?: MaterialMasterEntity;

  @Column({ name: 'material_variant_id', type: 'uuid', nullable: true })
  materialVariantId?: string;

  @ManyToOne(() => MaterialVariantEntity)
  @JoinColumn({ name: 'material_variant_id', foreignKeyConstraintName: 'stock_lot_material_variant_id_fkey' })
  materialVariant?: MaterialVariantEntity;

  @Column({ name: 'batch_id', type: 'uuid', nullable: true })
  batchId?: string;

  @ManyToOne(() => BatchEntity)
  @JoinColumn({ name: 'batch_id', foreignKeyConstraintName: 'stock_lot_batch_id_fkey' })
  batch?: BatchEntity;

  @Column({
    name: 'warehouse_type',
    type: 'enum',
    enum: ['rm', 'fg'],
    enumName: 'warehouse_type_enum',
  })
  warehouseType!: WarehouseType;

  @Column({ name: 'warehouse_location_id', type: 'uuid', nullable: true })
  warehouseLocationId?: string;

  @ManyToOne(() => WarehouseLocationEntity)
  @JoinColumn({ name: 'warehouse_location_id', foreignKeyConstraintName: 'stock_lot_warehouse_location_id_fkey' })
  warehouseLocation?: WarehouseLocationEntity;

  @Column({ name: 'topology_node_id', type: 'uuid', nullable: true })
  topologyNodeId?: string;

  @Column({ name: 'asset_id', type: 'uuid', nullable: true })
  assetId?: string;

  @Column({ name: 'quantity_on_hand', type: 'numeric', default: 0 })
  quantityOnHand!: number;

  @Column({ name: 'reserved_quantity', type: 'numeric', default: 0 })
  reservedQuantity!: number;

  @Column({
    name: 'quality_status',
    type: 'enum',
    enum: ['unrestricted', 'quarantine', 'blocked', 'rejected'],
    enumName: 'quality_status_enum',
    default: 'unrestricted',
  })
  qualityStatus!: QualityStatus;

  @Column({
    type: 'enum',
    enum: ['open', 'closed'],
    // No enumName: the database type is stock_lot_status_enum, the name TypeORM generates
    // itself; naming it explicitly makes the schema comparison want to recreate the type.
    default: 'open',
  })
  status!: StockLotStatus;

  @Column({ name: 'rfid_tag_id', nullable: true })
  rfidTagId?: string;

  @Column({ name: 'nfc_tag_id', nullable: true })
  nfcTagId?: string;

  @Column({ name: 'serialized_code', nullable: true })
  serializedCode?: string;
}

@Entity({ name: 'stock_movement' })
@Index('idx_stock_movement_tenant_lot', ['tenantId', 'stockLotId'])
@Index('idx_stock_movement_tenant_material_time', ['tenantId', 'materialId', 'occurredAt'])
@Index('idx_stock_movement_tenant_reference', ['tenantId', 'referenceType', 'referenceId'])
export class StockMovementEntity extends BaseTenantTimestamptzEntity {
  @Column({
    name: 'movement_type',
    type: 'enum',
    enum: ['receipt', 'putaway', 'pick', 'consume', 'produce', 'transfer', 'adjustment', 'dispatch', 'return', 'scrap'],
    enumName: 'stock_movement_type_enum',
  })
  movementType!: StockMovementType;

  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialMasterEntity)
  @JoinColumn({ name: 'material_id', foreignKeyConstraintName: 'stock_movement_material_id_fkey' })
  material?: MaterialMasterEntity;

  @Column({ name: 'material_variant_id', type: 'uuid', nullable: true })
  materialVariantId?: string;

  @ManyToOne(() => MaterialVariantEntity)
  @JoinColumn({ name: 'material_variant_id', foreignKeyConstraintName: 'stock_movement_material_variant_id_fkey' })
  materialVariant?: MaterialVariantEntity;

  @Column({ name: 'stock_lot_id', type: 'uuid' })
  stockLotId!: string;

  @ManyToOne(() => StockLotEntity)
  @JoinColumn({ name: 'stock_lot_id', foreignKeyConstraintName: 'stock_movement_stock_lot_id_fkey' })
  stockLot?: StockLotEntity;

  @Column({ type: 'numeric' })
  quantity!: number;

  @Column({ name: 'from_location_id', type: 'uuid', nullable: true })
  fromLocationId?: string;

  @ManyToOne(() => WarehouseLocationEntity)
  @JoinColumn({ name: 'from_location_id', foreignKeyConstraintName: 'stock_movement_from_location_id_fkey' })
  fromLocation?: WarehouseLocationEntity;

  @Column({ name: 'to_location_id', type: 'uuid', nullable: true })
  toLocationId?: string;

  @ManyToOne(() => WarehouseLocationEntity)
  @JoinColumn({ name: 'to_location_id', foreignKeyConstraintName: 'stock_movement_to_location_id_fkey' })
  toLocation?: WarehouseLocationEntity;

  @Column({ name: 'reference_type', nullable: true })
  referenceType?: string;

  @Column({ name: 'reference_id', type: 'uuid', nullable: true })
  referenceId?: string;

  @Column({ nullable: true, type: 'text' })
  reason?: string;

  @Column({
    name: 'capture_method',
    type: 'enum',
    enum: ['qr_scan', 'barcode_scan', 'rfid_scan', 'nfc_scan', 'manual'],
    enumName: 'capture_method_enum',
    nullable: true,
  })
  captureMethod?: CaptureMethod;

  @Column({ name: 'captured_tag_value', nullable: true })
  capturedTagValue?: string;

  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt!: Date;
}
