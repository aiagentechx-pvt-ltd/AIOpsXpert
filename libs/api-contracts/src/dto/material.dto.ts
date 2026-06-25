import { IsString, IsOptional, IsEnum, IsNotEmpty, IsBoolean, IsNumber, IsArray, IsObject } from 'class-validator';
import type { MaterialIndustryType, MaterialStatus, MaterialType, StockReceiptStatus } from '@aiopsxpert/domain';

export class CreateMaterialCategoryRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(['general', 'apparel', 'pharma_api', 'pharma_drug_product'])
  industryType!: MaterialIndustryType;

  @IsString()
  @IsOptional()
  defaultUnitOfMeasure?: string;

  @IsBoolean()
  @IsOptional()
  defaultHasVariants?: boolean;

  @IsBoolean()
  @IsOptional()
  defaultRequiresBatch?: boolean;

  @IsEnum(['unrestricted', 'quarantine'])
  @IsOptional()
  defaultReceiptStatus?: StockReceiptStatus;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  regulatoryApprovals?: string[];
}

export class UpdateMaterialCategoryRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  defaultUnitOfMeasure?: string;

  @IsBoolean()
  @IsOptional()
  defaultHasVariants?: boolean;

  @IsBoolean()
  @IsOptional()
  defaultRequiresBatch?: boolean;

  @IsEnum(['unrestricted', 'quarantine'])
  @IsOptional()
  defaultReceiptStatus?: StockReceiptStatus;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  regulatoryApprovals?: string[];

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class CreateMaterialMasterRequest {
  @IsString()
  @IsNotEmpty()
  materialCode!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(['raw_material', 'wip', 'finished_good'])
  materialType!: MaterialType;

  @IsString()
  @IsNotEmpty()
  materialCategoryId!: string;

  @IsString()
  @IsNotEmpty()
  baseUnitOfMeasure!: string;

  @IsBoolean()
  @IsOptional()
  hasVariants?: boolean;

  @IsBoolean()
  @IsOptional()
  requiresBatch?: boolean;

  @IsNumber()
  @IsOptional()
  reorderPoint?: number;

  @IsString()
  @IsOptional()
  defaultVendorId?: string;

  @IsString()
  @IsOptional()
  qrCode?: string;

  @IsString()
  @IsOptional()
  barcodeValue?: string;

  @IsObject()
  @IsOptional()
  attributes?: Record<string, unknown>;
}

export class UpdateMaterialMasterRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsEnum(['active', 'inactive', 'discontinued'])
  @IsOptional()
  status?: MaterialStatus;

  @IsNumber()
  @IsOptional()
  reorderPoint?: number;

  @IsString()
  @IsOptional()
  defaultVendorId?: string;

  @IsString()
  @IsOptional()
  qrCode?: string;

  @IsString()
  @IsOptional()
  barcodeValue?: string;

  @IsObject()
  @IsOptional()
  attributes?: Record<string, unknown>;
}

export class CreateMaterialVariantRequest {
  @IsString()
  @IsNotEmpty()
  variantCode!: string;

  @IsString()
  @IsOptional()
  color?: string;

  @IsString()
  @IsOptional()
  size?: string;

  @IsString()
  @IsOptional()
  qrCode?: string;

  @IsString()
  @IsOptional()
  barcodeValue?: string;

  @IsNumber()
  @IsOptional()
  reorderPoint?: number;

  @IsObject()
  @IsOptional()
  attributes?: Record<string, unknown>;
}

export class AddMaterialUomRequest {
  @IsString()
  @IsNotEmpty()
  uomCode!: string;

  @IsNumber()
  @IsNotEmpty()
  conversionFactorToBase!: number;

  @IsEnum(['purchase', 'issue', 'stock'])
  uomType!: 'purchase' | 'issue' | 'stock';
}
