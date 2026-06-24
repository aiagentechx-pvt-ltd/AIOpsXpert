import { TenantScoped } from './interfaces';

/** RM and FG share one state-machine shape; this is the only fork between them (ADR-0038). */
export type WarehouseType = 'rm' | 'fg';

/**
 * The full movement vocabulary for the append-only `StockMovement` ledger
 * (ADR-0038, `scrap` added by ADR-0047). Quantity is always a synchronous
 * projection over this ledger — never a separately maintained counter.
 */
export type StockMovementType =
  | 'receipt'
  | 'putaway'
  | 'pick'
  | 'consume'
  | 'produce'
  | 'transfer'
  | 'adjustment'
  | 'dispatch'
  | 'return'
  | 'scrap';

/** Goods-receipt → QC → release gate (ADR-0047). A lot is pickable only when `unrestricted`. */
export type QualityStatus = 'unrestricted' | 'quarantine' | 'blocked' | 'rejected';

export type StockLotStatus = 'open' | 'closed';

/** How a movement was actually captured (ADR-0042) — `manual` is a visible fallback, never silent. */
export type CaptureMethod = 'qr_scan' | 'barcode_scan' | 'rfid_scan' | 'nfc_scan' | 'manual';

export type LocationTagType = 'qr' | 'barcode' | 'rfid' | 'nfc';

export interface WarehouseLocation extends TenantScoped {
  id: string;
  topologyNodeId: string;
  code: string;
  name: string;
  capacityUnits?: number;
  locationTagValue?: string;
  locationTagType?: LocationTagType;
  isActive: boolean;
}

/**
 * A homogeneous quantity of one material(+variant?+batch?) at one location,
 * with one quality status (ADR-0047). Quantity changes only via `StockMovement`
 * rows referencing this lot — never a direct field edit outside the engine.
 */
export interface StockLot extends TenantScoped {
  id: string;
  materialId: string;
  materialVariantId?: string;
  batchId?: string;
  warehouseType: WarehouseType;
  /** Nullable — a lot can sit at zone level before bin-level putaway (ADR-0047). */
  warehouseLocationId?: string;
  topologyNodeId?: string;
  assetId?: string;
  quantityOnHand: number;
  reservedQuantity: number;
  qualityStatus: QualityStatus;
  status: StockLotStatus;
  /** Unit-level identifiers (ADR-0042) — unique per physical lot, not shared across a SKU. */
  rfidTagId?: string;
  nfcTagId?: string;
  serializedCode?: string;
}

export interface StockMovement extends TenantScoped {
  id: string;
  movementType: StockMovementType;
  materialId: string;
  materialVariantId?: string;
  stockLotId: string;
  /** Quantity in `MaterialMaster.baseUnitOfMeasure`, always (ADR-0048) — never a transactional unit. */
  quantity: number;
  fromLocationId?: string;
  toLocationId?: string;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
  captureMethod?: CaptureMethod;
  capturedTagValue?: string;
  occurredAt: Date;
  createdBy: string;
}

/** Available-to-Promise snapshot (ADR-0047) — the input shape the pure engine reasons over. */
export interface StockLotSnapshot {
  id: string;
  materialId: string;
  materialVariantId?: string;
  quantityOnHand: number;
  reservedQuantity: number;
  qualityStatus: QualityStatus;
  status: StockLotStatus;
  expiryDate?: Date | null;
  isFrozen?: boolean;
}
