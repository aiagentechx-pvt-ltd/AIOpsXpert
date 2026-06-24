import { ProductionRun } from './interfaces';

export interface ProductionRunRepository {
  save(run: ProductionRun): Promise<ProductionRun>;
  findById(id: string, tenantId: string): Promise<ProductionRun | null>;
  findActiveByAsset(assetId: string, tenantId: string): Promise<ProductionRun | null>;
  listByAsset(assetId: string, tenantId: string, limit?: number): Promise<ProductionRun[]>;
  listBySiteAndDate(siteId: string, startDate: Date, endDate: Date, tenantId: string): Promise<ProductionRun[]>;
}
