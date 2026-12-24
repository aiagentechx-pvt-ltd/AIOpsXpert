import { BreakdownSlaTarget } from './interfaces';

export interface BreakdownSlaTargetRepository {
  /** At most one target per priority. */
  listByTenant(tenantId: string): Promise<BreakdownSlaTarget[]>;
  /** Saves every target in one transaction: either all are stored or none. */
  saveAll(targets: BreakdownSlaTarget[]): Promise<BreakdownSlaTarget[]>;
}
