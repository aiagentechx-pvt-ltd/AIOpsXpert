import {
  ChecklistTemplate,
  JsonObject,
  StandardEventType,
  TaskTemplate,
  TaskTemplateDependency,
  UserRole,
  VersionConflictError,
  WoTask,
  WoTaskStatus,
  WorkOrder,
  WorkOrderHistory,
  WorkOrderPriority,
  WorkOrderStatus,
  WorkOrderType,
  WorkOrderTypePolicy,
  BusinessCalendar,
  Holiday
} from '@aiopsxpert/domain';

// Ids are plain uuids, never createId('<prefix>'): the work-order, task, history and checklist tables store id as uuid.
import { Clock, createId, minutesBetween, systemClock } from '@aiopsxpert/utils';

export interface CreateWorkOrderInput {
  tenantId: string;
  siteId: string;
  title?: string;
  description?: string;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  createdBy: string;
  createdAt?: Date;
  startAsDraft?: boolean;
}

export interface WorkflowEventBundle {
  workOrder: WorkOrder;
  history: WorkOrderHistory;
}

export interface GenerateTasksInput {
  tenantId: string;
  workOrderId: string;
  checklistTemplate: ChecklistTemplate;
  taskTemplates: TaskTemplate[];
  dependencies: TaskTemplateDependency[];
  assetIds?: string[];
  assetStrategy?: 'shared' | 'per_asset';
}

export interface TaskTransitionContext {
  byUserId: string;
  reason?: string;
  now?: Date;
  expectedVersion: number;
  remarks?: string;
  photoUrls?: string[];
  actualBreakdownReason?: string;
  /** The picked reason, or the reason already recorded on the work order; either satisfies requiresBreakdownReason. */
  breakdownReasonId?: string;
  policy?: Omit<WorkOrderTypePolicy, 'id' | 'tenantId' | 'isActive'>;
  workOrderType?: WorkOrderType;
}

export interface TaskTransitionResult {
  task: WoTask;
  history: WorkOrderHistory;
}

export interface SlaAlert {
  taskId: string;
  level: 'warning' | 'escalation' | 'breach';
  elapsedMinutes: number;
  thresholdPercentage: 70 | 90 | 100;
}

export interface WorkOrderMetrics {
  responseTimeMinutes: number | null;
  startDelayMinutes: number | null;
  mttrMinutes: number | null;
}

export class InvalidTransitionError extends Error {
  constructor(entity: string, id: string, from: string, to: string) {
    super(`${entity} ${id} cannot transition from ${from} to ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

export class SafetyViolationError extends Error {
  constructor(taskId: string, message: string) {
    super(`Safety Violation on Task ${taskId}: ${message}`);
    this.name = 'SafetyViolationError';
  }
}

export class CircularDependencyError extends Error {
  constructor(message: string = 'Task template dependencies contain a circular dependency') {
    super(message);
    this.name = 'CircularDependencyError';
  }
}

export class InsufficientStockError extends Error {
  constructor(partId: string, requested: number, available: number) {
    super(`Insufficient stock for part ${partId}. Requested: ${requested}, Available: ${available}`);
    this.name = 'InsufficientStockError';
  }
}

/**
 * Tenant-configurable policy that controls how a specific WorkOrderType
 * behaves in terms of lifecycle, SLA, assignment, and completion rules.
 */
export const DEFAULT_WO_TYPE_POLICIES: Record<WorkOrderType, Omit<WorkOrderTypePolicy, 'id' | 'tenantId' | 'isActive'>> = {
  [WorkOrderType.Breakdown]: {
    workOrderType: WorkOrderType.Breakdown,
    allowDraftStatus: false,
    requiresApproval: true,
    allowSelfAccept: true,
    slaUrgencyMultiplier: 2.0,
    autoEscalate: true,
    autoCloseDowntime: true,
    requiresCompletionPhoto: true,
    requiresBreakdownReason: true,
  },
  [WorkOrderType.Maintenance]: {
    workOrderType: WorkOrderType.Maintenance,
    allowDraftStatus: true,
    requiresApproval: true,
    allowSelfAccept: false,
    slaUrgencyMultiplier: 1.0,
    autoEscalate: false,
    autoCloseDowntime: false,
    requiresCompletionPhoto: false,
    requiresBreakdownReason: false,
  },
  [WorkOrderType.Qco]: {
    workOrderType: WorkOrderType.Qco,
    allowDraftStatus: true,
    requiresApproval: false,
    allowSelfAccept: true,
    slaUrgencyMultiplier: 0.5,
    autoEscalate: false,
    autoCloseDowntime: false,
    requiresCompletionPhoto: false,
    requiresBreakdownReason: false,
  },
  [WorkOrderType.Predictive]: {
    workOrderType: WorkOrderType.Predictive,
    allowDraftStatus: true,
    requiresApproval: true,
    allowSelfAccept: true,
    slaUrgencyMultiplier: 1.5,
    autoEscalate: true,
    autoCloseDowntime: false,
    requiresCompletionPhoto: true,
    requiresBreakdownReason: false,
  },
};

/** Pure function — returns the default policy for a given type. */
export function getDefaultPolicy(type: WorkOrderType): Omit<WorkOrderTypePolicy, 'id' | 'tenantId' | 'isActive'> {
  return DEFAULT_WO_TYPE_POLICIES[type];
}

export class MissingBreakdownReasonError extends Error {
  constructor(taskId: string) {
    super(`Task ${taskId} requires an actual breakdown reason for completion`);
    this.name = 'MissingBreakdownReasonError';
  }
}

export class MissingCompletionPhotoError extends Error {
  constructor(taskId: string) {
    super(`Task ${taskId} requires at least one completion photo`);
    this.name = 'MissingCompletionPhotoError';
  }
}

export class DuplicateWorkRequestError extends Error {
  constructor(assetId: string) {
    super(`A pending work request already exists for asset ${assetId}`);
    this.name = 'DuplicateWorkRequestError';
  }
}

export class ProcedureNotEditableError extends Error {
  constructor(procedureId: string, status: string) {
    super(`Procedure ${procedureId} cannot be edited because its status is ${status}`);
    this.name = 'ProcedureNotEditableError';
  }
}

const taskTransitions: Record<WoTaskStatus, WoTaskStatus[]> = {
  [WoTaskStatus.Assigned]: [WoTaskStatus.InProgress, WoTaskStatus.UnableToFix],
  [WoTaskStatus.InProgress]: [WoTaskStatus.Paused, WoTaskStatus.UnableToFix, WoTaskStatus.Completed],
  [WoTaskStatus.Paused]: [WoTaskStatus.InProgress, WoTaskStatus.UnableToFix],
  [WoTaskStatus.UnableToFix]: [WoTaskStatus.Assigned],
  [WoTaskStatus.Completed]: [],
  [WoTaskStatus.WaitingForParts]: [WoTaskStatus.InProgress, WoTaskStatus.UnableToFix]
};



export * from './sla.engine';
export * from './breakdown-period';
export * from './offline-sync.engine';
export * from './shift-handover.engine';
export * from './hierarchy.engine';
export * from './escalation.engine';
export * from './breakdown-filters';
export * from './asset-transfer.engine';
export * from './financial.engine';
export * from './automation.engine';
export { VersionConflictError } from '@aiopsxpert/domain';
export * from './breakdown-reason.rules';
export * from './breakdown-sla.rules';
export * from './breakdown-metrics';

export class WorkflowEngine {
  constructor(private readonly clock: Clock = systemClock) {}

  createWorkOrder(input: CreateWorkOrderInput): WorkflowEventBundle {
    const now = input.createdAt ?? this.clock();
    const policy = DEFAULT_WO_TYPE_POLICIES[input.type];
    const status = input.startAsDraft && policy.allowDraftStatus ? WorkOrderStatus.Draft : WorkOrderStatus.Created;

    const workOrder: WorkOrder = {
      id: createId(),
      tenantId: input.tenantId,
      siteId: input.siteId,
      title: input.title,
      description: input.description,
      type: input.type,
      priority: input.priority,
      status: status,
      createdBy: input.createdBy,
      createdAt: now,
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1
    };

    return {
      workOrder,
      history: this.createHistory(workOrder.tenantId, workOrder.id, StandardEventType.WorkOrderCreated, {
        toUserId: input.createdBy,
        metadata: {
          type: workOrder.type,
          priority: workOrder.priority,
          status: workOrder.status
        }
      })
    };
  }

  generateTasks(input: GenerateTasksInput): WoTask[] {
    if (input.checklistTemplate.tenantId !== input.tenantId) {
      throw new Error('Checklist template tenant does not match task generation tenant');
    }

    const sortedTemplates = this.sortTaskTemplates(input.taskTemplates, input.dependencies);
    const assetIds = input.assetIds?.length ? input.assetIds : [undefined];
    const strategy = input.assetStrategy ?? 'shared';
    const templatesToMaterialize =
      strategy === 'per_asset'
        ? sortedTemplates.flatMap((template) => assetIds.map((assetId) => ({ template, assetId })))
        : sortedTemplates.map((template, index) => ({ template, assetId: index === 0 ? assetIds[0] : undefined }));

    return templatesToMaterialize.map(({ template, assetId }) => ({
      id: createId(),
      tenantId: input.tenantId,
      workOrderId: input.workOrderId,
      taskTemplateId: template.id,
      assetId,
      name: template.name,
      description: template.description,
      status: WoTaskStatus.Assigned,
      slaMinutes: template.slaMinutes,
      assignedRole: template.assignedRole,
      estimatedDurationMinutes: template.estimatedDurationMinutes,
      slaBreached: false,
      isPaused: false,
      pauseCount: 0,
      requiresLoto: false,
      lotoStatus: 'pending',
      version: 1

    }));
  }

  sortTaskTemplates(taskTemplates: TaskTemplate[], dependencies: TaskTemplateDependency[]): TaskTemplate[] {
    const templateById = new Map(taskTemplates.map((template) => [template.id, template]));
    const incomingCount = new Map(taskTemplates.map((template) => [template.id, 0]));
    const outgoing = new Map<string, string[]>();

    for (const dependency of dependencies) {
      if (!templateById.has(dependency.taskTemplateId) || !templateById.has(dependency.dependsOnTaskTemplateId)) {
        continue;
      }

      incomingCount.set(dependency.taskTemplateId, (incomingCount.get(dependency.taskTemplateId) ?? 0) + 1);
      const list = outgoing.get(dependency.dependsOnTaskTemplateId) ?? [];
      list.push(dependency.taskTemplateId);
      outgoing.set(dependency.dependsOnTaskTemplateId, list);
    }

    const compareTemplates = (a: string, b: string) => {
      const left = templateById.get(a);
      const right = templateById.get(b);
      if (!left || !right) {
        return 0;
      }
      return left.groupId - right.groupId || left.sequenceOrder - right.sequenceOrder || left.name.localeCompare(right.name);
    };

    const ready = [...incomingCount.entries()]
      .filter(([, count]) => count === 0)
      .map(([id]) => id)
      .sort(compareTemplates);

    const sorted: TaskTemplate[] = [];
    while (ready.length > 0) {
      const currentId = ready.shift() as string;
      const current = templateById.get(currentId);
      if (current) {
        sorted.push(current);
      }

      for (const nextId of outgoing.get(currentId) ?? []) {
        const nextCount = (incomingCount.get(nextId) ?? 0) - 1;
        incomingCount.set(nextId, nextCount);
        if (nextCount === 0) {
          ready.push(nextId);
          ready.sort(compareTemplates);
        }
      }
    }

    if (sorted.length !== taskTemplates.length) {
      throw new CircularDependencyError();
    }

    return sorted;
  }

  startTask(task: WoTask, context: TaskTransitionContext): TaskTransitionResult {
    if (task.requiresLoto && task.lotoStatus !== 'applied') {
      throw new SafetyViolationError(task.id, 'Lockout/Tagout has not been applied by a supervisor.');
    }

    const now = context.now ?? this.clock();
    return this.transitionTask(task, WoTaskStatus.InProgress, context, {
      startedAt: task.startedAt ?? now,
      isPaused: false
    });
  }

  pauseTask(task: WoTask, context: TaskTransitionContext): TaskTransitionResult {
    const now = context.now ?? this.clock();
    return this.transitionTask(task, WoTaskStatus.Paused, context, {
      isPaused: true,
      pauseCount: task.pauseCount + 1,
      currentPauseStartedAt: now,
      pauseReason: context.reason
    });
  }

  resumeTask(
    task: WoTask, 
    context: TaskTransitionContext, 
    calendar: BusinessCalendar, 
    holidays: Holiday[]
  ): TaskTransitionResult {
    const now = context.now ?? this.clock();
    
    // Calculate how many business minutes were spent in the current pause
    let businessMinutesInPause = 0;
    if (task.isPaused && task.currentPauseStartedAt) {
      // Import SlaEngine dynamically or use it directly
      const { SlaEngine } = require('./sla.engine'); 
      businessMinutesInPause = SlaEngine.calculateBusinessMinutes(
        task.currentPauseStartedAt, 
        now, 
        calendar, 
        holidays
      );
    }

    return this.transitionTask(task, WoTaskStatus.InProgress, context, {
      isPaused: false,
      totalPauseDurationMinutes: (task.totalPauseDurationMinutes ?? 0) + businessMinutesInPause,
      currentPauseStartedAt: undefined,
      pauseReason: undefined
    });
  }

  markUnableToFix(task: WoTask, context: TaskTransitionContext): TaskTransitionResult {
    return this.transitionTask(task, WoTaskStatus.UnableToFix, context, {
      isPaused: false
    });
  }

  completeTask(task: WoTask, context: TaskTransitionContext): TaskTransitionResult {
    if (context.policy?.requiresBreakdownReason && !context.breakdownReasonId && !context.actualBreakdownReason) {
      throw new MissingBreakdownReasonError(task.id);
    }
    if (context.policy?.requiresCompletionPhoto && (!context.photoUrls || context.photoUrls.length === 0)) {
      throw new MissingCompletionPhotoError(task.id);
    }

    const now = context.now ?? this.clock();
    const actualDuration = minutesBetween(task.startedAt, now) ?? 0;

    return this.transitionTask(task, WoTaskStatus.Completed, context, {
      completedAt: now,
      actualDuration,
      isPaused: false,
      slaBreached: actualDuration > task.slaMinutes,
      notes: context.remarks,
      photoUrls: context.photoUrls
    });
  }

  calculateProgress(tasks: WoTask[]): number {
    if (tasks.length === 0) {
      return 0;
    }

    const completed = tasks.filter((task) => task.status === WoTaskStatus.Completed).length;
    return Math.round((completed / tasks.length) * 100);
  }

  updateWorkOrderProgress(workOrder: WorkOrder, tasks: WoTask[], expectedVersion: number): WorkOrder {
    this.assertVersion('WorkOrder', workOrder.id, expectedVersion, workOrder.version);
    const progressPercentage = this.calculateProgress(tasks);
    const status = progressPercentage === 100 ? WorkOrderStatus.Completed : workOrder.status;
    const completedAt = progressPercentage === 100 ? this.clock() : workOrder.completedAt;

    return {
      ...workOrder,
      status,
      completedAt,
      progressPercentage,
      version: workOrder.version + 1
    };
  }

  approveWorkOrder(workOrder: WorkOrder, context: { byUserId: string; reason?: string; expectedVersion: number }): { workOrder: WorkOrder; history: WorkOrderHistory } {
    this.assertVersion('WorkOrder', workOrder.id, context.expectedVersion, workOrder.version);
    
    if (workOrder.status === WorkOrderStatus.Approved) {
      throw new InvalidTransitionError('WorkOrder', workOrder.id, workOrder.status, WorkOrderStatus.Approved);
    }

    const approvedAt = this.clock();
    const updatedWorkOrder: WorkOrder = {
      ...workOrder,
      status: WorkOrderStatus.Approved,
      approvedAt,
      version: workOrder.version + 1
    };

    const history = this.createHistory(workOrder.tenantId, workOrder.id, 'WorkOrderApproved', {
      fromUserId: context.byUserId,
      reason: context.reason,
      metadata: {
        approvedAt: approvedAt.toISOString()
      }
    });

    return { workOrder: updatedWorkOrder, history };
  }

  validateReassignment(task: WoTask, expectedVersion: number): void {
    this.assertVersion('WoTask', task.id, expectedVersion, task.version);
    if (task.status === WoTaskStatus.Completed) {
      throw new InvalidTransitionError('WoTask', task.id, task.status, 'Reassigned');
    }
  }

  getSlaAlerts(tasks: WoTask[], now: Date = this.clock()): SlaAlert[] {
    return tasks.flatMap<SlaAlert>((task) => {
      const start = task.startedAt;
      if (!start || task.status === WoTaskStatus.Completed) {
        return [];
      }

      const elapsedMinutes = minutesBetween(start, now) ?? 0;
      const elapsedPercentage = (elapsedMinutes / task.slaMinutes) * 100;

      if (elapsedPercentage >= 100) {
        return [{ taskId: task.id, level: 'breach', elapsedMinutes, thresholdPercentage: 100 }];
      }

      if (elapsedPercentage >= 90) {
        return [{ taskId: task.id, level: 'escalation', elapsedMinutes, thresholdPercentage: 90 }];
      }

      if (elapsedPercentage >= 70) {
        return [{ taskId: task.id, level: 'warning', elapsedMinutes, thresholdPercentage: 70 }];
      }

      return [];
    });
  }

  getMetrics(workOrder: WorkOrder): WorkOrderMetrics {
    return {
      responseTimeMinutes: minutesBetween(workOrder.assignedAt, workOrder.startedAt),
      startDelayMinutes: minutesBetween(workOrder.assignedAt, workOrder.startedAt),
      mttrMinutes: minutesBetween(workOrder.startedAt, workOrder.completedAt)
    };
  }

  createHistory(
    tenantId: string,
    workOrderId: string,
    eventType: string,
    options: {
      fromUserId?: string;
      toUserId?: string;
      reason?: string;
      metadata?: JsonObject;
      timestamp?: Date;
    } = {}
  ): WorkOrderHistory {
    return {
      id: createId(),
      tenantId,
      workOrderId,
      eventType,
      fromUserId: options.fromUserId,
      toUserId: options.toUserId,
      reason: options.reason,
      timestamp: options.timestamp ?? this.clock(),
      metadata: options.metadata ?? {}
    };
  }

  cancelWorkOrder(workOrder: WorkOrder, context: { byUserId: string; reason?: string; expectedVersion: number }): { workOrder: WorkOrder; history: WorkOrderHistory } {
    this.assertVersion('WorkOrder', workOrder.id, context.expectedVersion, workOrder.version);
    
    if ([WorkOrderStatus.Completed, WorkOrderStatus.Approved, WorkOrderStatus.Cancelled].includes(workOrder.status)) {
      throw new InvalidTransitionError('WorkOrder', workOrder.id, workOrder.status, WorkOrderStatus.Cancelled);
    }

    const cancelledAt = this.clock();
    const updatedWorkOrder: WorkOrder = {
      ...workOrder,
      status: WorkOrderStatus.Cancelled,
      version: workOrder.version + 1
    };

    const history = this.createHistory(workOrder.tenantId, workOrder.id, 'WorkOrderCancelled', {
      fromUserId: context.byUserId,
      reason: context.reason,
      metadata: {
        cancelledAt: cancelledAt.toISOString()
      }
    });

    return { workOrder: updatedWorkOrder, history };
  }

  reopenWorkOrder(workOrder: WorkOrder, context: { byUserId: string; reason: string; expectedVersion: number }): { workOrder: WorkOrder; history: WorkOrderHistory } {
    this.assertVersion('WorkOrder', workOrder.id, context.expectedVersion, workOrder.version);

    if (![WorkOrderStatus.Completed, WorkOrderStatus.Approved].includes(workOrder.status)) {
      throw new InvalidTransitionError('WorkOrder', workOrder.id, workOrder.status, WorkOrderStatus.Reopened);
    }

    const reopenedAt = this.clock();
    const updatedWorkOrder: WorkOrder = {
      ...workOrder,
      status: WorkOrderStatus.Reopened,
      reopenedAt,
      completedAt: undefined,
      approvedAt: undefined,
      progressPercentage: 0,
      version: workOrder.version + 1
    };

    const history = this.createHistory(workOrder.tenantId, workOrder.id, StandardEventType.WorkOrderReopened, {
      fromUserId: context.byUserId,
      reason: context.reason,
      metadata: {
        reopenedAt: reopenedAt.toISOString(),
        previousStatus: workOrder.status
      }
    });

    return { workOrder: updatedWorkOrder, history };
  }

  reviewWorkOrder(workOrder: WorkOrder, context: { byUserId: string; rating: number; reviewComment?: string; expectedVersion: number }): { workOrder: WorkOrder; history: WorkOrderHistory } {
    this.assertVersion('WorkOrder', workOrder.id, context.expectedVersion, workOrder.version);

    const reviewedAt = this.clock();
    const updatedWorkOrder: WorkOrder = {
      ...workOrder,
      reviewRating: context.rating,
      reviewComment: context.reviewComment,
      reviewedBy: context.byUserId,
      reviewedAt,
      version: workOrder.version + 1
    };

    const history = this.createHistory(workOrder.tenantId, workOrder.id, 'WorkOrderReviewed', {
      fromUserId: context.byUserId,
      metadata: {
        rating: context.rating,
        ...(context.reviewComment ? { reviewComment: context.reviewComment } : {}),
        reviewedAt: reviewedAt.toISOString()
      }
    });

    return { workOrder: updatedWorkOrder, history };
  }

  private transitionTask(
    task: WoTask,
    nextStatus: WoTaskStatus,
    context: TaskTransitionContext,
    patch: Partial<WoTask>
  ): TaskTransitionResult {
    this.assertVersion('WoTask', task.id, context.expectedVersion, task.version);

    if (!taskTransitions[task.status].includes(nextStatus)) {
      throw new InvalidTransitionError('WoTask', task.id, task.status, nextStatus);
    }

    const transitionedTask: WoTask = {
      ...task,
      ...patch,
      status: nextStatus,
      version: task.version + 1
    };

    return {
      task: transitionedTask,
      history: this.createHistory(task.tenantId, task.workOrderId, `Task${this.toEventName(nextStatus)}`, {
        fromUserId: context.byUserId,
        reason: context.reason,
        metadata: {
          taskId: task.id,
          fromStatus: task.status,
          toStatus: nextStatus
        }
      })
    };
  }

  private assertVersion(entity: string, id: string, expectedVersion: number, actualVersion: number): void {
    if (expectedVersion !== actualVersion) {
      throw new VersionConflictError(entity, id, expectedVersion, actualVersion);
    }
  }

  private toEventName(status: WoTaskStatus): string {
    return status
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
  }
}

export function createDefaultChecklist(tenantId: string, categoryId: string): {
  checklist: ChecklistTemplate;
  tasks: TaskTemplate[];
  dependencies: TaskTemplateDependency[];
} {
  const checklistId = createId();
  const inspectId = createId();
  const isolateId = createId();
  const repairId = createId();
  const verifyId = createId();

  const tasks: TaskTemplate[] = [
    {
      id: inspectId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Inspect asset and confirm fault',
      description: 'Initial diagnosis and safety confirmation.',
      slaMinutes: 20,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 15,
      isMandatory: true,
      groupId: 1,
      sequenceOrder: 1
    },
    {
      id: isolateId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Isolate energy source',
      description: 'Apply lockout and verify zero-energy state.',
      slaMinutes: 15,
      assignedRole: UserRole.Electrician,
      estimatedDurationMinutes: 10,
      isMandatory: true,
      groupId: 1,
      sequenceOrder: 2
    },
    {
      id: repairId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Repair failed component',
      description: 'Perform corrective maintenance and record spare usage.',
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 45,
      isMandatory: true,
      groupId: 2,
      sequenceOrder: 1
    },
    {
      id: verifyId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Verify operation and close task',
      description: 'Run operational check and document completion.',
      slaMinutes: 30,
      assignedRole: UserRole.Supervisor,
      estimatedDurationMinutes: 20,
      isMandatory: true,
      groupId: 3,
      sequenceOrder: 1
    }
  ];

  const dependencies: TaskTemplateDependency[] = [
    {
      id: createId(),
      tenantId,
      taskTemplateId: repairId,
      dependsOnTaskTemplateId: inspectId
    },
    {
      id: createId(),
      tenantId,
      taskTemplateId: repairId,
      dependsOnTaskTemplateId: isolateId
    },
    {
      id: createId(),
      tenantId,
      taskTemplateId: verifyId,
      dependsOnTaskTemplateId: repairId
    }
  ];

  return {
    checklist: {
      id: checklistId,
      tenantId,
      name: 'Breakdown response checklist',
      categoryId,
      operationType: WorkOrderType.Breakdown
    },
    tasks,
    dependencies
  };
}

export function createPmChecklist(tenantId: string, categoryId: string): {
  checklist: ChecklistTemplate;
  tasks: TaskTemplate[];
  dependencies: TaskTemplateDependency[];
} {
  const checklistId = createId();
  const reviewSopId = createId();
  const performPmId = createId();
  const recordMeterId = createId();
  const signOffId = createId();

  const tasks: TaskTemplate[] = [
    {
      id: reviewSopId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Review SOP/Procedure',
      description: 'Read and understand the maintenance procedure before starting.',
      estimatedDurationMinutes: 15,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 1,
      sequenceOrder: 1,
      slaMinutes: 30
    },
    {
      id: performPmId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Perform preventive tasks',
      description: 'Execute all maintenance steps as per the procedure.',
      estimatedDurationMinutes: 60,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 2,
      sequenceOrder: 1,
      slaMinutes: 120
    },
    {
      id: recordMeterId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Record meter readings',
      description: 'Capture current asset meter values (hours, cycles, etc.).',
      estimatedDurationMinutes: 10,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 2,
      sequenceOrder: 2,
      slaMinutes: 30
    },
    {
      id: signOffId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Supervisor sign-off',
      description: 'Final review and sign-off by the maintenance supervisor.',
      estimatedDurationMinutes: 15,
      assignedRole: UserRole.Supervisor,
      isMandatory: true,
      groupId: 3,
      sequenceOrder: 1,
      slaMinutes: 60
    }
  ];

  const dependencies: TaskTemplateDependency[] = [
    { id: createId(), tenantId, taskTemplateId: performPmId, dependsOnTaskTemplateId: reviewSopId },
    { id: createId(), tenantId, taskTemplateId: recordMeterId, dependsOnTaskTemplateId: performPmId },
    { id: createId(), tenantId, taskTemplateId: signOffId, dependsOnTaskTemplateId: recordMeterId }
  ];

  return {
    checklist: {
      id: checklistId,
      tenantId,
      name: 'Preventive maintenance checklist',
      categoryId,
      operationType: WorkOrderType.Maintenance
    },
    tasks,
    dependencies
  };
}

export function createQcoChecklist(tenantId: string, categoryId: string): {
  checklist: ChecklistTemplate;
  tasks: TaskTemplate[];
  dependencies: TaskTemplateDependency[];
} {
  const checklistId = createId();
  const prepToolsId = createId();
  const removeToolId = createId();
  const installToolId = createId();
  const verifyToolId = createId();

  const tasks: TaskTemplate[] = [
    {
      id: prepToolsId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Prepare changeover tools',
      description: 'Gather all tools and parts required for the changeover.',
      estimatedDurationMinutes: 15,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 1,
      sequenceOrder: 1,
      slaMinutes: 30
    },
    {
      id: removeToolId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Remove current tooling',
      description: 'Safely remove the existing tooling from the asset.',
      estimatedDurationMinutes: 20,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 2,
      sequenceOrder: 1,
      slaMinutes: 60
    },
    {
      id: installToolId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Install new tooling',
      description: 'Install and align the new tooling for the next production run.',
      estimatedDurationMinutes: 20,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 2,
      sequenceOrder: 2,
      slaMinutes: 60
    },
    {
      id: verifyToolId,
      tenantId,
      checklistTemplateId: checklistId,
      name: 'Run test piece and verify',
      description: 'Perform a trial run and verify quality standards.',
      estimatedDurationMinutes: 10,
      assignedRole: UserRole.Mechanic,
      isMandatory: true,
      groupId: 3,
      sequenceOrder: 1,
      slaMinutes: 30
    }
  ];

  const dependencies: TaskTemplateDependency[] = [
    { id: createId(), tenantId, taskTemplateId: removeToolId, dependsOnTaskTemplateId: prepToolsId },
    { id: createId(), tenantId, taskTemplateId: installToolId, dependsOnTaskTemplateId: removeToolId },
    { id: createId(), tenantId, taskTemplateId: verifyToolId, dependsOnTaskTemplateId: installToolId }
  ];

  return {
    checklist: {
      id: checklistId,
      tenantId,
      name: 'Quick changeover (QCO) checklist',
      categoryId,
      operationType: WorkOrderType.Qco
    },
    tasks,
    dependencies
  };
}

export function createChecklistByType(tenantId: string, categoryId: string, type: WorkOrderType) {
  switch (type) {
    case WorkOrderType.Breakdown: return createDefaultChecklist(tenantId, categoryId);
    case WorkOrderType.Maintenance: return createPmChecklist(tenantId, categoryId);
    case WorkOrderType.Qco: return createQcoChecklist(tenantId, categoryId);
    default: return createDefaultChecklist(tenantId, categoryId);
  }
}
