import { 
  WoTask, 
  EscalationRule, 
  EscalationTriggerCondition, 
  EscalationActionType, 
  WoTaskStatus 
} from '@aiopsxpert/domain';
import { minutesBetween, systemClock } from '@aiopsxpert/utils';

export interface EscalationResult {
  taskId: string;
  ruleId: string;
  action: EscalationActionType;
  notifyUserIds: string[];
}

export class EscalationEngine {
  constructor(private readonly clock = systemClock) {}

  /**
   * Evaluates a task against active escalation rules to determine if any actions should be triggered.
   * Assumes the caller filters out rules that do not match the task's tenant or priority.
   */
  evaluate(task: WoTask, rules: EscalationRule[]): EscalationResult[] {
    const results: EscalationResult[] = [];
    const now = this.clock();

    for (const rule of rules) {
      if (!rule.isActive) continue;

      // If rule has a specific priority, it must match the task's priority (assuming tasks inherit WO priority, or rule applies to WO)
      // For this pure logic, we assume the caller passes rules that are applicable to this task's priority.

      let isTriggered = false;

      switch (rule.triggerCondition) {
        case EscalationTriggerCondition.TaskNotStarted:
          if (task.status === WoTaskStatus.Assigned || task.status === WoTaskStatus.WaitingForParts) {
            const elapsedSinceCreation = task.createdAt ? (minutesBetween(task.createdAt, now) ?? 0) : 0;
            if (elapsedSinceCreation >= rule.delayMinutes) {
              isTriggered = true;
            }
          }
          break;

        case EscalationTriggerCondition.TaskNotCompleted:
          if (task.status === WoTaskStatus.InProgress || task.status === WoTaskStatus.Assigned) {
            const elapsedSinceCreation = task.createdAt ? (minutesBetween(task.createdAt, now) ?? 0) : 0;
            if (elapsedSinceCreation >= rule.delayMinutes) {
              isTriggered = true;
            }
          }
          break;

        case EscalationTriggerCondition.SlaBreach:
          if (task.status !== WoTaskStatus.Completed && task.status !== WoTaskStatus.UnableToFix) {
             const elapsedSinceCreation = task.createdAt ? (minutesBetween(task.createdAt, now) ?? 0) : 0;
             if (elapsedSinceCreation >= rule.delayMinutes) {
               isTriggered = true;
             }
          }
          break;
      }

      if (isTriggered) {
        results.push({
          taskId: task.id,
          ruleId: rule.id,
          action: rule.escalationAction,
          notifyUserIds: rule.notifyUserIds || []
        });
      }
    }

    return results;
  }
}
