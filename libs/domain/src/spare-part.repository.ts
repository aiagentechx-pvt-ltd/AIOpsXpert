import { SparePart } from './interfaces';

export interface SparePartRepository {
  create(part: SparePart): Promise<SparePart>;
  findByTenant(tenantId: string): Promise<SparePart[]>;
  findById(tenantId: string, id: string): Promise<SparePart | null>;
  findBySite(tenantId: string, siteId: string): Promise<SparePart[]>;
  findLowStock(tenantId: string): Promise<SparePart[]>;
  /**
   * Lowers the stock by `quantity`, which must be above 0, and answers the part with what is left. Answers `null`, and
   * changes nothing, when less than `quantity` is left, or the part is deleted or not the tenant's.
   * A caller that takes several parts in one unit of work throws on `null`, so that nothing is stored, and takes them
   * in the order of their ids, so that two callers never wait for each other.
   */
  takeStock(tenantId: string, id: string, quantity: number): Promise<SparePart | null>;
  /**
   * Adds to the stock, or lowers it, also below zero and also of a deleted part. Throws when the tenant has no such part
   * or `quantityDelta` is not a finite number.
   */
  adjustStock(tenantId: string, id: string, quantityDelta: number): Promise<SparePart>;
  update(tenantId: string, id: string, updates: Partial<Omit<SparePart, 'id' | 'tenantId'>>): Promise<SparePart>;
}
