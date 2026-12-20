import { Column, Entity, Index } from 'typeorm';
import {
  MaterialIndustryType,
  MaterialStatus,
  MaterialType,
  StockReceiptStatus,
} from '@aiopsxpert/domain';
import { BaseTenantTimestamptzEntity } from './base.entity';

@Entity({ name: 'material_category' })
@Index(['tenantId', 'name'], { unique: true })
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
@Index(['tenantId', 'materialCode'], { unique: true })
@Index(['tenantId', 'materialCategoryId'])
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

  @Index({ unique: true, where: '"barcode_value" IS NOT NULL' })
  @Column({ name: 'barcode_value', nullable: true })
  barcodeValue?: string;

  @Column({ type: 'jsonb', nullable: true })
  attributes?: Record<string, unknown>;
}

@Entity({ name: 'material_variant' })
@Index(['tenantId', 'variantCode'], { unique: true })
@Index(['tenantId', 'materialId'])
export class MaterialVariantEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @Column({ name: 'variant_code' })
  variantCode!: string;

  @Column({ nullable: true })
  color?: string;

  @Column({ nullable: true })
  size?: string;

  @Column({ name: 'qr_code', nullable: true })
  qrCode?: string;

  @Index({ unique: true, where: '"barcode_value" IS NOT NULL' })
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
@Index(['tenantId', 'materialId', 'uomCode'], { unique: true })
export class MaterialUomEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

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
