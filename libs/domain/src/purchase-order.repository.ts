import { PurchaseOrder, PurchaseOrderStatus } from './interfaces';

export interface PurchaseOrderRepository {
  create(order: PurchaseOrder): Promise<PurchaseOrder>;
  findByTenant(tenantId: string): Promise<PurchaseOrder[]>;
  findById(tenantId: string, id: string): Promise<PurchaseOrder | null>;
  updateStatus(tenantId: string, id: string, status: PurchaseOrderStatus, approvedBy?: string): Promise<PurchaseOrder>;
  findByVendor(tenantId: string, vendorId: string): Promise<PurchaseOrder[]>;
}
