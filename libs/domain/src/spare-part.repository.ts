import { SparePart } from './interfaces';

export interface SparePartRepository {
  create(part: SparePart): Promise<SparePart>;
  findByTenant(tenantId: string): Promise<SparePart[]>;
  findById(tenantId: string, id: string): Promise<SparePart | null>;
  findBySite(tenantId: string, siteId: string): Promise<SparePart[]>;
  findLowStock(tenantId: string): Promise<SparePart[]>;
  adjustStock(tenantId: string, id: string, quantityDelta: number): Promise<SparePart>;
  update(tenantId: string, id: string, updates: Partial<Omit<SparePart, 'id' | 'tenantId'>>): Promise<SparePart>;
}
