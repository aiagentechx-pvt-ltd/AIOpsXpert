import {
  AutomationActionType,
  AutomationCondition,
  AutomationRule,
  AutomationTriggerEvent,
  JsonObject
} from '@aiopsxpert/domain';

// Which action types can produce a new automation trigger event.
// Used to detect circular dependencies (e.g. CreateWo action on WoCreated trigger).
const ACTION_EMITS_TRIGGER: Partial<Record<AutomationActionType, AutomationTriggerEvent>> = {
  [AutomationActionType.CreateWo]: AutomationTriggerEvent.WoCreated,
};

export interface AutomationContext {
  tenantId: string;
  triggerEvent: AutomationTriggerEvent;
  payload: JsonObject;
  /**
   * When the triggering event was itself produced by an automation action,
   * this is the ID of the rule that produced it. Used to break circular chains.
   */
  sourceRuleId?: string;
}

export class AutomationEngine {
  /**
   * Evaluates all active automation rules for a given trigger event.
   * Returns matched rules, skipping any that would form a circular chain.
   * Callers must log `circular_automation_blocked` for each rule whose id
   * matches context.sourceRuleId (see AutomationEventHandlerService).
   */
  evaluate(rules: AutomationRule[], context: AutomationContext): AutomationRule[] {
    return rules.filter(rule => {
      if (!rule.isActive) return false;
      if (rule.triggerEvent !== context.triggerEvent) return false;
      if (context.sourceRuleId === rule.id) return false;
      return this.evaluateConditions(rule.conditions, context.payload);
    });
  }

  /**
   * Returns true if one of the rule's actions can produce the same trigger event
   * the rule listens on — a static circular dependency.
   */
  hasCircularDependency(rule: AutomationRule): boolean {
    return rule.actions.some(
      (action) => ACTION_EMITS_TRIGGER[action.type] === rule.triggerEvent
    );
  }

  public evaluateConditions(conditions: AutomationCondition[], payload: JsonObject): boolean {
    if (!conditions || conditions.length === 0) return true;

    // Default to AND logic for all conditions
    return conditions.every(condition => {
      const actualValue = this.getNestedValue(payload, condition.field);
      
      switch (condition.operator) {
        case 'eq':
          return String(actualValue) === String(condition.value);
        case 'neq':
          return String(actualValue) !== String(condition.value);
        case 'gt':
          return Number(actualValue) > Number(condition.value);
        case 'lt':
          return Number(actualValue) < Number(condition.value);
        case 'in':
          return Array.isArray(condition.value) && condition.value.includes(String(actualValue));
        case 'contains':
          return typeof actualValue === 'string' && actualValue.includes(String(condition.value));
        default:
          return false;
      }
    });
  }

  /**
   * @param sourceRuleId - the rule that triggered this execution; included in
   *   any published event payloads so downstream handlers can detect circular chains.
   */
  public async executeActions(actions: any[], payload: any, tenantId: string, sourceRuleId?: string): Promise<void> {
    for (const action of actions) {
      switch (action.type) {
        case AutomationActionType.Notify:
          break;
        case AutomationActionType.CreateWo:
          // When the caller later publishes a WorkOrderCreated event for this WO,
          // it must include { sourceRuleId } in the payload so circular chains are blocked.
          break;
        case AutomationActionType.AutoAssign:
        case AutomationActionType.UpdatePriority:
        case AutomationActionType.AddComment:
          break;
        default:
          break;
      }
    }
  }

  private getNestedValue(obj: any, path: string): any {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
  }
}
