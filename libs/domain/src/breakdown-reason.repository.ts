import { BreakdownReason } from './interfaces';

export interface BreakdownReasonRepository {
  /** Every reason of the tenant, active or not, ordered by name. */
  listByTenant(tenantId: string): Promise<BreakdownReason[]>;
  /** Only the reasons that can still be picked, ordered by name. */
  listActiveByTenant(tenantId: string): Promise<BreakdownReason[]>;
  findById(tenantId: string, id: string): Promise<BreakdownReason | null>;
  /** Resolves the reasons shown on a list of work orders in one query. */
  findByIds(tenantId: string, ids: string[]): Promise<BreakdownReason[]>;
  save(reason: BreakdownReason): Promise<BreakdownReason>;
}
