import { SparePartUsage } from './interfaces';

export interface SparePartUsageRepository {
  logUsage(usage: SparePartUsage): Promise<SparePartUsage>;
  findByWorkOrder(tenantId: string, workOrderId: string): Promise<SparePartUsage[]>;
  findByAsset(tenantId: string, assetId: string): Promise<SparePartUsage[]>;
  totalCostByWorkOrder(tenantId: string, workOrderId: string): Promise<number>;
  totalCostByAsset(tenantId: string, assetId: string): Promise<number>;
  totalCostByDateRange(tenantId: string, from: Date, to: Date): Promise<number>;
}
