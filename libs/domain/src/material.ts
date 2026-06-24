import { TenantScoped } from './interfaces';

/**
 * Open-set like `AssetCategory.industryType` (ADR-0038) — not a closed enum,
 * so a new vertical is a data row, not a code change.
 */
export type MaterialIndustryType = 'general' | 'apparel' | 'pharma_api' | 'pharma_drug_product';

export type MaterialType = 'raw_material' | 'wip' | 'finished_good';

export type MaterialStatus = 'active' | 'inactive' | 'discontinued';

/** The status a freshly received lot starts at (ADR-0047 goods-receipt gate). */
export type StockReceiptStatus = 'unrestricted' | 'quarantine';

export interface MaterialCategory extends TenantScoped {
  id: string;
  name: string;
  industryType: MaterialIndustryType;
  defaultUnitOfMeasure?: string;
  defaultHasVariants: boolean;
  defaultRequiresBatch: boolean;
  defaultReceiptStatus: StockReceiptStatus;
  regulatoryApprovals: string[];
  isActive: boolean;
}

export interface MaterialMaster extends TenantScoped {
  id: string;
  materialCode: string;
  name: string;
  materialType: MaterialType;
  materialCategoryId: string;
  baseUnitOfMeasure: string;
  hasVariants: boolean;
  requiresBatch: boolean;
  status: MaterialStatus;
  reorderPoint?: number;
  defaultVendorId?: string;
  /** SKU-level static code — populated here only when `hasVariants=false` (ADR-0042). */
  qrCode?: string;
  barcodeValue?: string;
  attributes?: Record<string, unknown>;
}

/** Only created when `MaterialMaster.hasVariants=true` (ADR-0038). */
export interface MaterialVariant extends TenantScoped {
  id: string;
  materialId: string;
  variantCode: string;
  color?: string;
  size?: string;
  qrCode?: string;
  barcodeValue?: string;
  reorderPoint?: number;
  status: MaterialStatus;
  attributes?: Record<string, unknown>;
}

/** Alternate purchase/issue units that convert to `MaterialMaster.baseUnitOfMeasure` (ADR-0048). */
export interface MaterialUom extends TenantScoped {
  id: string;
  materialId: string;
  uomCode: string;
  conversionFactorToBase: number;
  uomType: 'purchase' | 'issue' | 'stock';
}
