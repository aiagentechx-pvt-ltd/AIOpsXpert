import { StockLot, StockMovement, WarehouseLocation } from './warehouse';

export interface WarehouseLocationRepository {
  create(location: Omit<WarehouseLocation, 'id'>): Promise<WarehouseLocation>;
  findByTenant(tenantId: string): Promise<WarehouseLocation[]>;
  findById(tenantId: string, id: string): Promise<WarehouseLocation | null>;
  findByTopologyNode(tenantId: string, topologyNodeId: string): Promise<WarehouseLocation[]>;
}

export interface StockLotRepository {
  create(lot: Omit<StockLot, 'id'>): Promise<StockLot>;
  findById(tenantId: string, id: string): Promise<StockLot | null>;
  findByMaterial(tenantId: string, materialId: string, materialVariantId?: string): Promise<StockLot[]>;
  /** Candidates for picking: open, unrestricted, not-expired lots for a material(+variant), oldest-expiry first. */
  findPickCandidates(tenantId: string, materialId: string, materialVariantId?: string): Promise<StockLot[]>;
  applyQuantityDelta(tenantId: string, id: string, quantityDelta: number, reservedDelta?: number): Promise<StockLot>;
  updateQualityStatus(tenantId: string, id: string, qualityStatus: StockLot['qualityStatus']): Promise<StockLot>;
}

export interface StockMovementRepository {
  create(movement: Omit<StockMovement, 'id'>): Promise<StockMovement>;
  findByTenant(tenantId: string, from?: Date, to?: Date): Promise<StockMovement[]>;
  findByStockLot(tenantId: string, stockLotId: string): Promise<StockMovement[]>;
  findByMaterial(tenantId: string, materialId: string, from?: Date, to?: Date): Promise<StockMovement[]>;
}
