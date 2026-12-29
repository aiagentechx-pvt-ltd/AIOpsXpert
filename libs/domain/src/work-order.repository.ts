import { Inspection, InspectionItem, WorkOrder, WorkOrderAsset, WorkOrderHistory } from './index';

export interface WorkOrderRepository {
  saveWorkOrder(workOrder: WorkOrder): Promise<WorkOrder>;
  findById(tenantId: string, id: string): Promise<WorkOrder | null>;
  listWorkOrders(tenantId: string): Promise<WorkOrder[]>;
  saveWorkOrderAsset(asset: WorkOrderAsset): Promise<WorkOrderAsset>;
  listWorkOrderAssetsByWorkOrderId(tenantId: string, workOrderId: string): Promise<WorkOrderAsset[]>;
  listWorkOrderAssetsByAssetId(tenantId: string, assetId: string): Promise<WorkOrderAsset[]>;
  saveWorkOrderHistory(history: WorkOrderHistory): Promise<WorkOrderHistory>;
  listWorkOrderHistory(tenantId: string, workOrderId: string): Promise<WorkOrderHistory[]>;
  /** One flat list for all the work orders, in no set order. */
  listHistoryByWorkOrders(tenantId: string, workOrderIds: string[]): Promise<WorkOrderHistory[]>;
  saveInspection(inspection: Inspection, items: InspectionItem[]): Promise<{ inspection: Inspection; items: InspectionItem[] }>;
  listInspections(tenantId: string, workOrderId: string): Promise<Array<Inspection & { items: InspectionItem[] }>>;
  listRecentHistory(tenantId: string, limit: number): Promise<WorkOrderHistory[]>;

  // Dashboard & Metrics
  /** With a site, only the work orders of that site. */
  countActiveWorkOrders(tenantId: string, siteId?: string): Promise<number>;
  countSlaWarnings(tenantId: string): Promise<number>;
  calculateSlaCompliance(tenantId: string, from?: Date, to?: Date): Promise<{ totalCompleted: number }>;
  /** With a site, only the work orders of that site; the limit applies to those. */
  listActiveWorkOrdersForDashboard(tenantId: string, limit: number, siteId?: string): Promise<WorkOrder[]>;
  findByCreatedBy(tenantId: string, userId: string): Promise<WorkOrder[]>;
  findByAsset(tenantId: string, assetId: string): Promise<WorkOrder[]>;
  save(workOrder: WorkOrder): Promise<WorkOrder>;
  findByTenant(tenantId: string, options?: { skip?: number; take?: number }): Promise<{ items: WorkOrder[]; total: number }>;
}
