import { AutomationRule, AutomationTriggerEvent } from './interfaces';

export interface AutomationRuleRepository {
  create(rule: AutomationRule): Promise<AutomationRule>;
  findByTenant(tenantId: string): Promise<AutomationRule[]>;
  findByTriggerEvent(tenantId: string, event: AutomationTriggerEvent): Promise<AutomationRule[]>;
  findById(tenantId: string, id: string): Promise<AutomationRule | null>;
  update(tenantId: string, id: string, updates: Partial<Omit<AutomationRule, 'id' | 'tenantId'>>): Promise<AutomationRule>;
  toggleActive(tenantId: string, id: string, isActive: boolean): Promise<void>;
  incrementExecutionCount(tenantId: string, id: string): Promise<void>;
  countActiveByTenant(tenantId: string): Promise<number>;
}
