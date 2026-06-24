import { AssignmentRule } from './index';

/**
 * Domain repository interface for tenant-configurable assignment rules.
 * Rules are evaluated in priority order; first matching rule wins.
 * If no rule matches, the system falls back to FIFO assignment.
 */
export interface AssignmentRuleRepository {
  create(rule: AssignmentRule): Promise<AssignmentRule>;
  findByTenant(tenantId: string): Promise<AssignmentRule[]>;
  findActiveByTenant(tenantId: string): Promise<AssignmentRule[]>;
  findById(tenantId: string, id: string): Promise<AssignmentRule | null>;
  update(tenantId: string, id: string, updates: Partial<Omit<AssignmentRule, 'id' | 'tenantId'>>): Promise<AssignmentRule>;
  toggleActive(tenantId: string, id: string, isActive: boolean): Promise<void>;
  delete(tenantId: string, id: string): Promise<void>;
  reorder(tenantId: string, ruleIds: string[]): Promise<void>;
}
