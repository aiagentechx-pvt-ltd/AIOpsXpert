import { SparePartUsage } from './interfaces';

export interface SparePartUsageRepository {
  logUsage(usage: SparePartUsage): Promise<SparePartUsage>;
  findByWorkOrder(tenantId: string, workOrderId: string): Promise<SparePartUsage[]>;
  /** Usage of a task without an asset counts for the only asset of its work order, and for none when there are several. */
  findByAsset(tenantId: string, assetId: string): Promise<SparePartUsage[]>;
  totalCostByWorkOrder(tenantId: string, workOrderId: string): Promise<number>;
  /** The cost of the usage that `findByAsset` returns. */
  totalCostByAsset(tenantId: string, assetId: string): Promise<number>;
  totalCostByDateRange(tenantId: string, from: Date, to: Date): Promise<number>;
}
