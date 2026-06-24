import { PartsIndent } from './interfaces';

export interface PartsIndentRepository {
  findByTenant(tenantId: string): Promise<PartsIndent[]>;
  findById(tenantId: string, id: string): Promise<PartsIndent | null>;
  findByWorkOrder(tenantId: string, workOrderId: string): Promise<PartsIndent[]>;
  findByRequestedBy(tenantId: string, userId: string): Promise<PartsIndent[]>;
  findPendingByTenant(tenantId: string): Promise<PartsIndent[]>;
  save(indent: PartsIndent): Promise<PartsIndent>;
}
