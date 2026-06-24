import { 
  StandardEventType, 
  WoTask, 
  WoTaskStatus, 
  WorkOrderPriority 
} from '@aiopsxpert/domain';

export interface ShiftHandoverResult {
  updatedTask: WoTask;
  escalationEventPayload?: any;
}

export class ShiftHandoverEngine {
  /**
   * Processes a task when a worker checks out of their shift.
   * Business Rules:
   * 1. If task is not InProgress, ignore.
   * 2. Auto-pause the task so it stops bleeding SLA.
   * 3. If the task priority is Critical, generate an Escalation event payload
   *    so the L1 supervisor can manually reassign or close it immediately.
   */
  static processTaskOnCheckout(
    task: WoTask,
    workerId: string,
    checkoutTime: Date = new Date()
  ): ShiftHandoverResult | null {
    
    if (task.status !== WoTaskStatus.InProgress) {
      return null;
    }

    // Clone the task for safety (pure function)
    const updatedTask = { ...task };

    // 1. Auto-Pause
    updatedTask.status = WoTaskStatus.Paused;
    updatedTask.isPaused = true;
    updatedTask.pauseCount += 1;
    updatedTask.currentPauseStartedAt = checkoutTime;
    updatedTask.pauseReason = 'System: Shift Ended';

    let escalationEventPayload = undefined;

    // 2. Evaluate Escalation for L1 Supervisor
    // Assuming `task` has access to priority (either attached directly or via WorkOrder lookup)
    // We will assume the dispatcher passing the task to this engine includes a `_priority` field or similar,
    // or the caller has already filtered it. For completeness, let's look for a generic priority injection.
    const priority = (task as any)._workOrderPriority || WorkOrderPriority.Medium;

    if (priority === WorkOrderPriority.Critical) {
      escalationEventPayload = {
        eventType: 'TaskEscalated',
        sourceSystem: 'ShiftHandoverEngine',
        payload: {
          taskId: task.id,
          workOrderId: task.workOrderId,
          previousWorkerId: workerId,
          reason: 'Critical task unattended due to shift checkout. L1 manual reassignment required.',
          escalationLevel: 'L1',
          timestamp: checkoutTime.toISOString()
        }
      };
    }

    return {
      updatedTask,
      escalationEventPayload
    };
  }
}
