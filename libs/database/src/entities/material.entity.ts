import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  MaterialIndustryType,
  MaterialStatus,
  MaterialType,
  StockReceiptStatus,
} from '@aiopsxpert/domain';
import { BaseTenantTimestamptzEntity } from './base.entity';

@Entity({ name: 'material_category' })
@Index('uq_material_category_tenant_name', ['tenantId', 'name'], { unique: true, where: '"is_deleted" = false' })
export class MaterialCategoryEntity extends BaseTenantTimestamptzEntity {
  @Column()
  name!: string;

  @Column({ name: 'industry_type', type: 'varchar' })
  industryType!: MaterialIndustryType;

  @Column({ name: 'default_unit_of_measure', nullable: true })
  defaultUnitOfMeasure?: string;

  @Column({ name: 'default_has_variants', default: false })
  defaultHasVariants!: boolean;

  @Column({ name: 'default_requires_batch', default: false })
  defaultRequiresBatch!: boolean;

  @Column({
    name: 'default_receipt_status',
    type: 'enum',
    enum: ['unrestricted', 'quarantine'],
    enumName: 'stock_receipt_status_enum',
    default: 'unrestricted',
  })
  defaultReceiptStatus!: StockReceiptStatus;

  @Column({ name: 'regulatory_approvals', type: 'jsonb', default: '[]' })
  regulatoryApprovals!: string[];

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}

@Entity({ name: 'material_master' })
@Index('uq_material_master_tenant_code', ['tenantId', 'materialCode'], { unique: true, where: '"is_deleted" = false' })
@Index('uq_material_master_tenant_barcode', ['tenantId', 'barcodeValue'], {
  unique: true,
  where: '"barcode_value" IS NOT NULL',
})
@Index('idx_material_master_tenant_category', ['tenantId', 'materialCategoryId'])
export class MaterialMasterEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'material_code' })
  materialCode!: string;

  @Column()
  name!: string;

  @Column({
    name: 'material_type',
    type: 'enum',
    enum: ['raw_material', 'wip', 'finished_good'],
    enumName: 'material_type_enum',
  })
  materialType!: MaterialType;

  @Column({ name: 'material_category_id', type: 'uuid' })
  materialCategoryId!: string;

  @ManyToOne(() => MaterialCategoryEntity)
  @JoinColumn({ name: 'material_category_id', foreignKeyConstraintName: 'material_master_material_category_id_fkey' })
  materialCategory?: MaterialCategoryEntity;

  @Column({ name: 'base_unit_of_measure' })
  baseUnitOfMeasure!: string;

  @Column({ name: 'has_variants', default: false })
  hasVariants!: boolean;

  @Column({ name: 'requires_batch', default: false })
  requiresBatch!: boolean;

  @Column({
    type: 'enum',
    enum: ['active', 'inactive', 'discontinued'],
    enumName: 'material_status_enum',
    default: 'active',
  })
  status!: MaterialStatus;

  @Column({ name: 'reorder_point', type: 'numeric', nullable: true })
  reorderPoint?: number;

  @Column({ name: 'default_vendor_id', type: 'uuid', nullable: true })
  defaultVendorId?: string;

  @Column({ name: 'qr_code', nullable: true })
  qrCode?: string;

  @Column({ name: 'barcode_value', nullable: true })
  barcodeValue?: string;

  @Column({ type: 'jsonb', nullable: true })
  attributes?: Record<string, unknown>;
}

@Entity({ name: 'material_variant' })
@Index('uq_material_variant_tenant_code', ['tenantId', 'variantCode'], { unique: true, where: '"is_deleted" = false' })
@Index('uq_material_variant_tenant_barcode', ['tenantId', 'barcodeValue'], {
  unique: true,
  where: '"barcode_value" IS NOT NULL',
})
@Index('idx_material_variant_tenant_material', ['tenantId', 'materialId'])
export class MaterialVariantEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialMasterEntity)
  @JoinColumn({ name: 'material_id', foreignKeyConstraintName: 'material_variant_material_id_fkey' })
  material?: MaterialMasterEntity;

  @Column({ name: 'variant_code' })
  variantCode!: string;

  @Column({ nullable: true })
  color?: string;

  @Column({ nullable: true })
  size?: string;

  @Column({ name: 'qr_code', nullable: true })
  qrCode?: string;

  @Column({ name: 'barcode_value', nullable: true })
  barcodeValue?: string;

  @Column({ name: 'reorder_point', type: 'numeric', nullable: true })
  reorderPoint?: number;

  @Column({
    type: 'enum',
    enum: ['active', 'inactive', 'discontinued'],
    enumName: 'material_status_enum',
    default: 'active',
  })
  status!: MaterialStatus;

  @Column({ type: 'jsonb', nullable: true })
  attributes?: Record<string, unknown>;
}

@Entity({ name: 'material_uom' })
@Index('uq_material_uom_tenant_material_code', ['tenantId', 'materialId', 'uomCode'], {
  unique: true,
  where: '"is_deleted" = false',
})
export class MaterialUomEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialMasterEntity)
  @JoinColumn({ name: 'material_id', foreignKeyConstraintName: 'material_uom_material_id_fkey' })
  material?: MaterialMasterEntity;

  @Column({ name: 'uom_code' })
  uomCode!: string;

  @Column({ name: 'conversion_factor_to_base', type: 'numeric' })
  conversionFactorToBase!: number;

  @Column({
    name: 'uom_type',
    type: 'enum',
    enum: ['purchase', 'issue', 'stock'],
    enumName: 'material_uom_type_enum',
  })
  uomType!: 'purchase' | 'issue' | 'stock';
}
