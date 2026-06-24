import { WorkRequest, WorkRequestStatus } from './interfaces';

export interface WorkRequestRepository {
  create(request: WorkRequest): Promise<WorkRequest>;
  findByTenant(tenantId: string): Promise<WorkRequest[]>;
  findById(tenantId: string, id: string): Promise<WorkRequest | null>;
  updateStatus(tenantId: string, id: string, status: WorkRequestStatus, respondedBy?: string, rejectedReason?: string): Promise<WorkRequest>;
  listPending(tenantId: string): Promise<WorkRequest[]>;
  countByStatus(tenantId: string): Promise<Record<WorkRequestStatus, number>>;
  setConvertedWorkOrder(tenantId: string, id: string, workOrderId: string): Promise<void>;
}
