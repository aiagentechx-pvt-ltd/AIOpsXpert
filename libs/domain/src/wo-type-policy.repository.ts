import { WorkOrderTypePolicy, WorkOrderType } from './interfaces';

export interface WoTypePolicyRepository {
  findByTenantAndType(tenantId: string, type: WorkOrderType): Promise<WorkOrderTypePolicy | null>;
  findAllByTenant(tenantId: string): Promise<WorkOrderTypePolicy[]>;
  upsert(policy: WorkOrderTypePolicy): Promise<WorkOrderTypePolicy>;
  delete(tenantId: string, id: string): Promise<void>;
}
