import { EscalationRule, EscalationTriggerCondition } from './interfaces';

export interface EscalationRuleRepository {
  create(rule: EscalationRule): Promise<EscalationRule>;
  findByTenant(tenantId: string): Promise<EscalationRule[]>;
  findActive(tenantId: string): Promise<EscalationRule[]>;
  findById(tenantId: string, id: string): Promise<EscalationRule | null>;
  update(tenantId: string, id: string, updates: Partial<Omit<EscalationRule, 'id' | 'tenantId'>>): Promise<EscalationRule>;
  toggleActive(tenantId: string, id: string, isActive: boolean): Promise<void>;
}
