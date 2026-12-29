import {
  ApproveWorkOrderRequest,
  RevokeWorkOrderRequest,
  ReviewWorkOrderRequest,
  ReopenWorkOrderRequest,
  AssignTaskRequest,
  CreateInspectionRequest,
  CreateWorkOrderRequest,
  DashboardResponse,
  GenerateTasksRequest,
  ReassignTaskRequest,
  TransitionTaskRequest,
  BulkReassignTasksRequest,
} from '@aiopsxpert/api-contracts';
import { AssignmentDecision, AssignmentEngine, WorkerLoadItem } from '@aiopsxpert/assignment';
import {
  ASSIGNMENT_ENGINE,
  AUDIT_ENGINE,
  EVENT_BUS,
  Inspection,
  InspectionItem,
  StandardEventType,
  User,
  WORKFLOW_ENGINE,
  WORK_ORDER_REPOSITORY,
  WoTask,
  WoTaskStatus,
  WorkOrder,
  WorkOrderRepository,
  WorkOrderStatus,
  AssignmentStatus,
  WorkerSession,
  TaskRepository,
  TASK_REPOSITORY,
  WorkforceRepository,
  WORKFORCE_REPOSITORY,
  ProcurementRepository,
  PROCUREMENT_REPOSITORY,
  CalendarRepository,
  CALENDAR_REPOSITORY,
  WorkOrderPriority,
  ASSIGNMENT_RULE_REPOSITORY,
  AssignmentRuleRepository,
  TenantContext,
  ASSET_REPOSITORY,
  AssetRepository,
  SKILL_REPOSITORY,
  SkillRepository,
  AUTOMATION_RULE_REPOSITORY,
  AutomationRuleRepository,
  WO_TYPE_POLICY_REPOSITORY,
  WoTypePolicyRepository,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  BREAKDOWN_REASON_REPOSITORY,
  BreakdownReasonRepository,
  WorkOrderHistory,
  DowntimeCauseCategory,
  DowntimeRecord,
  WorkOrderType,
  AUTOMATION_ENGINE,
  INVENTORY_SERVICE,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { Inject, Injectable, NotFoundException, Scope } from '@nestjs/common';

import { InMemoryEventBus } from '@aiopsxpert/event-bus';
// Ids are plain uuids, never createId('<prefix>'): the tables written here store id as uuid.
import { createId } from '@aiopsxpert/utils';
import {
  WorkflowEngine,
  createChecklistByType,
  AutomationEngine,
  getDefaultPolicy,
  recordBreakdownReason,
} from '@aiopsxpert/workflow';
import { InventoryService } from '@aiopsxpert/inventory';
import { AppAuditService } from '../audit/app-audit.service';

@Injectable()
export class WorkOrderService {
  constructor(
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly repository: WorkOrderRepository,
    @Inject(WORKFLOW_ENGINE)
    private readonly workflow: WorkflowEngine,
    @Inject(ASSIGNMENT_ENGINE)
    private readonly assignmentEngine: AssignmentEngine,
    // AUDIT_ENGINE is bound to AppAuditService, which saves the row: await every record call.
    @Inject(AUDIT_ENGINE)
    private readonly audit: AppAuditService,
    @Inject(EVENT_BUS)
    private readonly eventBus: InMemoryEventBus,
    @Inject(TASK_REPOSITORY)
    private readonly taskRepo: TaskRepository,
    @Inject(WORKFORCE_REPOSITORY)
    private readonly workforceRepo: WorkforceRepository,
    @Inject(PROCUREMENT_REPOSITORY)
    private readonly procurementRepo: ProcurementRepository,
    @Inject(CALENDAR_REPOSITORY)
    private readonly calendarRepo: CalendarRepository,
    @Inject(ASSIGNMENT_RULE_REPOSITORY)
    private readonly assignmentRuleRepo: AssignmentRuleRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(SKILL_REPOSITORY)
    private readonly skillRepo: SkillRepository,
    @Inject(AUTOMATION_RULE_REPOSITORY)
    private readonly automationRuleRepo: AutomationRuleRepository,
    @Inject(AUTOMATION_ENGINE)
    private readonly automationEngine: AutomationEngine,
    @Inject(INVENTORY_SERVICE)
    private readonly inventoryService: InventoryService,
    @Inject(WO_TYPE_POLICY_REPOSITORY)
    private readonly woTypePolicyRepo: WoTypePolicyRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepo: DowntimeRepository,
    @Inject(BREAKDOWN_REASON_REPOSITORY)
    private readonly breakdownReasonRepo: BreakdownReasonRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  private async getWoTypePolicy(type: WorkOrderType) {
    const policy = await this.woTypePolicyRepo.findByTenantAndType(this.tenantId, type);
    return policy || { ...getDefaultPolicy(type), id: 'fallback', tenantId: this.tenantId, isActive: true };
  }

  /**
   * Loads the tenant's reason and applies the recording rules without saving anything,
   * so an unknown or deactivated reason, or a reason on a work order that is not a breakdown, is refused before the change is stored.
   */
  private async applyBreakdownReason(workOrder: WorkOrder, breakdownReasonId: string, byUserId: string) {
    const reason = await this.breakdownReasonRepo.findById(this.tenantId, breakdownReasonId);
    if (!reason) {
      throw new EntityNotFoundError('BreakdownReason', breakdownReasonId);
    }
    return recordBreakdownReason(workOrder, reason, byUserId);
  }

  /** Saves the history and audit rows of a recorded reason; call it after the work order itself is saved. */
  private async saveRecordedBreakdownReason(
    previous: WorkOrder,
    recorded: ReturnType<typeof recordBreakdownReason>,
    byUserId: string,
  ) {
    await this.repository.saveWorkOrderHistory(recorded.history);
    await this.audit.record({
      entityType: 'WORK_ORDER',
      entityId: recorded.workOrder.id,
      action: 'BREAKDOWN_REASON_RECORDED',
      oldValue: { breakdownReasonId: previous.breakdownReasonId ?? null },
      newValue: { breakdownReasonId: recorded.workOrder.breakdownReasonId ?? null },
      context: {
        tenantId: recorded.workOrder.tenantId,
        performedBy: byUserId,
        reason: 'Breakdown reason recorded',
      },
    });
  }

  async createWorkOrder(input: CreateWorkOrderRequest & { createdBy: string }) {
    const tenantId = this.tenantId;
    const policy = await this.getWoTypePolicy(input.type);

    const created = this.workflow.createWorkOrder({
      ...input,
      tenantId,
      siteId: input.siteId,
      title: input.title,
      description: input.description,
      startAsDraft: input.startAsDraft,
    });
    const reasonRecording = input.breakdownReasonId
      ? await this.applyBreakdownReason(created.workOrder, input.breakdownReasonId, input.createdBy)
      : null;
    const savedWorkOrder = await this.repository.saveWorkOrder(reasonRecording?.workOrder ?? created.workOrder);

    for (const assetId of input.assetIds ?? []) {
      await this.repository.saveWorkOrderAsset({
        id: createId(),
        tenantId: tenantId,
        workOrderId: savedWorkOrder.id,
        assetId,
      });

      // Auto-create Downtime if policy requires it
      if (policy.autoCloseDowntime) {
        const activeDowntime = await this.downtimeRepo.findActiveByAssetId(tenantId, assetId);
        if (!activeDowntime) {
          await this.downtimeRepo.save({
            id: createId(),
            tenantId,
            assetId,
            workOrderId: savedWorkOrder.id,
            startedAt: created.workOrder.createdAt,
            causeCategory: DowntimeCauseCategory.Breakdown,
            reportedBy: savedWorkOrder.createdBy,
            reportedAt: created.workOrder.createdAt,
            isPlanned: false,
          });
        }
      }

      // Vendor WO Auto-Check
      const contracts = await this.procurementRepo.findContractsByAsset(tenantId, assetId);
      const activeContracts = contracts.filter(
        (c) => c.isActive && new Date() >= new Date(c.startDate) && new Date() <= new Date(c.endDate),
      );

      for (const contract of activeContracts) {
        const hist = this.workflow.createHistory(tenantId, savedWorkOrder.id, 'SystemComment', {
          reason: `Asset is currently under active contract (${contract.contractType}) with Vendor ${contract.vendorId}. Contract #: ${contract.contractNumber}`,
        });
        await this.repository.saveWorkOrderHistory(hist);
      }
    }

    await this.repository.saveWorkOrderHistory(created.history);

    await this.eventBus.publish({
      tenantId: tenantId,
      eventType: StandardEventType.WorkOrderCreated,
      sourceSystem: 'Internal',
      payload: {
        workOrderId: created.workOrder.id,
        type: created.workOrder.type,
        priority: created.workOrder.priority,
      },
    });

    await this.audit.record({
      entityType: 'WORK_ORDER',
      entityId: created.workOrder.id,
      action: 'CREATED',
      newValue: {
        type: created.workOrder.type,
        priority: created.workOrder.priority,
        status: created.workOrder.status,
      },
      context: {
        tenantId: tenantId,
        performedBy: input.createdBy,
        reason: 'Work order created',
      },
    });
    if (reasonRecording) {
      await this.saveRecordedBreakdownReason(created.workOrder, reasonRecording, input.createdBy);
    }

    return {
      workOrder: savedWorkOrder,
      history: created.history,
    };
  }

  async listWorkOrders() {
    const tenantId = this.tenantId;
    const workOrders = await this.repository.listWorkOrders(tenantId);

    return this.withTasksAndHistory(workOrders);
  }

  async listWorkOrdersByCreator(userId: string) {
    const tenantId = this.tenantId;
    const workOrders = await this.repository.findByCreatedBy(tenantId, userId);

    return this.withTasksAndHistory(workOrders);
  }

  async listWorkOrdersByAsset(assetId: string) {
    const tenantId = this.tenantId;
    const workOrders = await this.repository.findByAsset(tenantId, assetId);

    return this.withTasksAndHistory(workOrders);
  }

  private async withTasksAndHistory(
    workOrders: WorkOrder[],
  ): Promise<Array<WorkOrder & { tasks: WoTask[]; history: WorkOrderHistory[] }>> {
    const tenantId = this.tenantId;
    const workOrderIds = workOrders.map((workOrder) => workOrder.id);
    const tasksByWorkOrderId = groupByWorkOrder(await this.taskRepo.listTasksByWorkOrders(tenantId, workOrderIds));
    const historyByWorkOrderId = groupByWorkOrder(await this.repository.listHistoryByWorkOrders(tenantId, workOrderIds));

    return workOrders.map((workOrder) => ({
      ...workOrder,
      tasks: tasksByWorkOrderId.get(workOrder.id) ?? [],
      history: historyByWorkOrderId.get(workOrder.id) ?? [],
    }));
  }

  async listUnableToFixTasks(): Promise<WoTask[]> {
    const tenantId = this.tenantId;
    return this.taskRepo.listTasksByStatus(tenantId, WoTaskStatus.UnableToFix);
  }

  async listTasks(workOrderId: string): Promise<WoTask[]> {
    const tenantId = this.tenantId;
    await this.getWorkOrder(tenantId, workOrderId);
    return this.taskRepo.listTasksByWorkOrder(tenantId, workOrderId);
  }

  async generateTasks(workOrderId: string, input: GenerateTasksRequest): Promise<WoTask[]> {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);
    const checklist = createChecklistByType(tenantId, input.checklistCategoryId, workOrder.type);
    const assetIds =
      input.assetIds ??
      (await this.repository.listWorkOrderAssetsByWorkOrderId(tenantId, workOrderId)).map((item) => item.assetId);

    const generated = this.workflow.generateTasks({
      tenantId: workOrder.tenantId,
      workOrderId,
      checklistTemplate: checklist.checklist,
      taskTemplates: checklist.tasks,
      dependencies: checklist.dependencies,
      assetIds,
      assetStrategy: input.assetStrategy,
    });

    await this.taskRepo.saveTasks(generated);

    await this.repository.saveWorkOrderHistory(
      this.workflow.createHistory(workOrder.tenantId, workOrder.id, 'TasksGenerated', {
        metadata: { taskCount: generated.length },
      }),
    );

    return generated;
  }

  async assignTask(taskId: string, input: AssignTaskRequest): Promise<AssignmentDecision> {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const workOrder = await this.getWorkOrder(tenantId, task.workOrderId);

    const allUsers = await this.workforceRepo.listUsersByTenant(tenantId);
    const users = allUsers.filter((u) => u.role === task.assignedRole);
    const sessions = await this.workforceRepo.listActiveSessions(tenantId);
    const rules = await this.assignmentRuleRepo.findActiveByTenant(tenantId);
    const loadItems: WorkerLoadItem[] = await this.taskRepo.listActiveWorkerLoads(tenantId);
    const lastAssignmentTimestamps = await this.taskRepo.getLastAssignmentTimestamps(
      tenantId,
      users.map((u) => u.id),
    );

    const asset = task.assetId ? await this.assetRepo.findById(tenantId, task.assetId) : null;
    const skillRequirements = asset ? await this.skillRepo.findRequirementsByAssetCategory(tenantId, asset.categoryId) : [];

    const userIds = users.map((u) => u.id);
    const userSkills = (await Promise.all(userIds.map((id) => this.skillRepo.findUserSkills(tenantId, id)))).flat();

    const decision = this.assignmentEngine.assign({
      tenantId: task.tenantId,
      workOrderId: task.workOrderId,
      task,
      priority: workOrder.priority,
      workOrderType: workOrder.type,
      users,
      sessions,
      loadItems,
      rules,
      userSkills,
      skillRequirements,
      lastAssignmentTimestamps,
      options: {
        supervisorTriggered: input.supervisorTriggered,
        allowCrossSkill: input.allowCrossSkill,
      },
    });

    await this.taskRepo.saveAssignment(decision.assignment);
    await this.taskRepo.saveTask({
      ...task,
      status: WoTaskStatus.Assigned,
      version: task.version + 1,
    });

    await this.repository.saveWorkOrderHistory(
      this.workflow.createHistory(task.tenantId, task.workOrderId, StandardEventType.AssignmentPerformed, {
        toUserId: decision.selectedUser.id,
        metadata: {
          taskId,
          loadScore: decision.log.loadScore,
          wasIdle: decision.log.wasIdle,
          wasPreempted: decision.log.wasPreempted,
        },
      }),
    );

    workOrder.status = WorkOrderStatus.Assigned;
    workOrder.assignedAt = workOrder.assignedAt ?? decision.assignment.assignedAt;
    workOrder.version += 1;

    await this.repository.saveWorkOrder(workOrder);

    void this.eventBus.publish({
      tenantId: task.tenantId,
      eventType: StandardEventType.AssignmentPerformed,
      sourceSystem: 'Internal',
      payload: {
        taskId,
        workOrderId: task.workOrderId,
        selectedUserId: decision.selectedUser.id,
        wasPreempted: decision.log.wasPreempted,
        taskName: task.name,
        workOrderTitle: workOrder.title ?? null,
        assetId: task.assetId ?? null,
      },
    });

    return decision;
  }

  async startTask(taskId: string, input: TransitionTaskRequest) {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const workOrder = await this.getWorkOrder(tenantId, task.workOrderId);
    const result = this.workflow.startTask(task, {
      byUserId: input.byUserId as string,
      expectedVersion: input.expectedVersion,
      reason: input.reason,
    });

    await this.taskRepo.saveTask(result.task);
    await this.repository.saveWorkOrderHistory(result.history);

    workOrder.status = WorkOrderStatus.InProgress;
    workOrder.startedAt = workOrder.startedAt ?? result.task.startedAt;
    workOrder.version += 1;

    await this.repository.saveWorkOrder(workOrder);

    return result;
  }

  async completeTask(taskId: string, input: TransitionTaskRequest) {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const workOrder = await this.getWorkOrder(tenantId, task.workOrderId);
    const policy = await this.getWoTypePolicy(workOrder.type);
    const byUserId = input.byUserId as string;
    const reasonRecording = input.breakdownReasonId
      ? await this.applyBreakdownReason(workOrder, input.breakdownReasonId, byUserId)
      : null;
    const workOrderWithReason = reasonRecording?.workOrder ?? workOrder;

    const result = this.workflow.completeTask(task, {
      ...input,
      byUserId,
      expectedVersion: input.expectedVersion,
      policy,
      workOrderType: workOrder.type,
      breakdownReasonId: workOrderWithReason.breakdownReasonId,
    });

    // Inventory consumption
    if (input.partsConsumed && input.partsConsumed.length > 0) {
      for (const part of input.partsConsumed) {
        await this.inventoryService.consumePart(tenantId, taskId, part.partId, part.quantity, input.byUserId as string);
      }
    }

    const updatedTask = await this.taskRepo.saveTask(result.task);
    await this.repository.saveWorkOrderHistory(result.history);

    // Update progress
    const tasks = await this.taskRepo.listTasksByWorkOrder(tenantId, workOrder.id);
    const updatedWo = this.workflow.updateWorkOrderProgress(workOrderWithReason, tasks, workOrderWithReason.version);
    const savedWo = await this.repository.saveWorkOrder(updatedWo);
    if (reasonRecording) {
      await this.saveRecordedBreakdownReason(workOrder, reasonRecording, byUserId);
    }

    // Auto-close Downtime if policy requires it and WO is completed
    if (policy.autoCloseDowntime && savedWo.status === WorkOrderStatus.Completed) {
      const woAssets = await this.repository.listWorkOrderAssetsByWorkOrderId(tenantId, workOrder.id);
      for (const woAsset of woAssets) {
        const activeDt = await this.downtimeRepo.findActiveByAssetId(tenantId, woAsset.assetId);
        if (activeDt && activeDt.workOrderId === workOrder.id) {
          activeDt.endedAt = savedWo.completedAt ?? new Date();
          activeDt.durationMinutes = Math.round((activeDt.endedAt.getTime() - activeDt.startedAt.getTime()) / 60000);
          await this.downtimeRepo.save(activeDt);
        }
      }
    }

    await this.eventBus.publish({
      tenantId: task.tenantId,
      eventType: StandardEventType.TaskCompleted,
      sourceSystem: 'Internal',
      payload: {
        taskId,
        workOrderId: task.workOrderId,
        actualDuration: result.task.actualDuration ?? null,
        slaBreached: result.task.slaBreached,
      },
    });

    return result;
  }

  async pauseTask(taskId: string, input: TransitionTaskRequest) {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const result = this.workflow.pauseTask(task, {
      byUserId: input.byUserId as string,
      expectedVersion: input.expectedVersion,
      reason: input.reason,
    });

    await this.taskRepo.saveTask(result.task);
    await this.repository.saveWorkOrderHistory(result.history);
    return result;
  }

  async resumeTask(taskId: string, input: TransitionTaskRequest) {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const calendars = await this.calendarRepo.findCalendarByTenant(tenantId);
    const calendar = calendars[0];
    if (!calendar) throw new EntityNotFoundError('BusinessCalendar');
    const holidays = await this.calendarRepo.findHolidaysByCalendar(tenantId, calendar.id);

    const result = this.workflow.resumeTask(
      task,
      {
        byUserId: input.byUserId as string,
        expectedVersion: input.expectedVersion,
        reason: input.reason,
      },
      calendar,
      holidays,
    );

    await this.taskRepo.saveTask(result.task);
    await this.repository.saveWorkOrderHistory(result.history);
    return result;
  }

  async markUnableToFix(taskId: string, input: TransitionTaskRequest) {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const result = this.workflow.markUnableToFix(task, {
      byUserId: input.byUserId as string,
      expectedVersion: input.expectedVersion,
      reason: input.reason,
    });

    await this.taskRepo.saveTask(result.task);
    await this.repository.saveWorkOrderHistory(result.history);
    return result;
  }

  async getAssetQrView(assetId: string) {
    const tenantId = this.tenantId;
    const assetRecords = await this.repository.listWorkOrderAssetsByAssetId(tenantId, assetId);
    const workOrderIds = assetRecords.map((item) => item.workOrderId);
    const activeWorkOrders = (await Promise.all(workOrderIds.map((id) => this.getWorkOrder(tenantId, id)))).filter(
      (workOrder) => ![WorkOrderStatus.Completed, WorkOrderStatus.Approved, WorkOrderStatus.Cancelled].includes(workOrder.status),
    );

    return {
      assetId,
      activeWorkOrders,
      tasks: await Promise.all(activeWorkOrders.map((wo) => this.taskRepo.listTasksByWorkOrder(tenantId, wo.id))).then((res) =>
        res.flat(),
      ),
    };
  }

  async reassignTask(taskId: string, input: ReassignTaskRequest): Promise<AssignmentDecision | any> {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);
    const workOrder = await this.getWorkOrder(tenantId, task.workOrderId);

    this.workflow.validateReassignment(task, input.expectedVersion);

    let decision: AssignmentDecision | undefined = undefined;
    let targetUser: any;

    if (input.targetUserId) {
      targetUser = await this.workforceRepo.findUserById(tenantId, input.targetUserId);
      if (!targetUser) throw new EntityNotFoundError('User', input.targetUserId);
    } else {
      const users = await this.workforceRepo.listUsersByTenant(tenantId);
      const sessions = await this.workforceRepo.listActiveSessions(tenantId);
      const rules = await this.assignmentRuleRepo.findActiveByTenant(tenantId);
      const loadItems = await this.taskRepo.listActiveWorkerLoads(tenantId);
      const lastAssignmentTimestamps = await this.taskRepo.getLastAssignmentTimestamps(
        tenantId,
        users.map((u) => u.id),
      );

      const asset = task.assetId ? await this.assetRepo.findById(tenantId, task.assetId) : null;
      const skillRequirements = asset ? await this.skillRepo.findRequirementsByAssetCategory(tenantId, asset.categoryId) : [];

      const userIds = users.map((u) => u.id);
      const userSkills = (await Promise.all(userIds.map((id) => this.skillRepo.findUserSkills(tenantId, id)))).flat();

      decision = this.assignmentEngine.assign({
        tenantId: task.tenantId,
        workOrderId: task.workOrderId,
        task,
        priority: workOrder.priority,
        workOrderType: workOrder.type,
        users,
        sessions,
        loadItems,
        rules,
        userSkills,
        skillRequirements,
        lastAssignmentTimestamps,
        options: {
          supervisorTriggered: input.supervisorTriggered,
          allowCrossSkill: input.allowCrossSkill,
        },
      });
      targetUser = decision.selectedUser;
    }

    const assignment = decision?.assignment || {
      id: createId(),
      tenantId: task.tenantId,
      woTaskId: task.id,
      userId: targetUser.id,
      role: task.assignedRole,
      status: AssignmentStatus.Assigned,
      assignedAt: new Date(),
    };

    const updatedTask: WoTask = {
      ...task,
      status: WoTaskStatus.Assigned,
      isPaused: false,
      version: task.version + 1,
    };

    await this.taskRepo.saveTask(updatedTask);
    await this.taskRepo.saveAssignment(assignment);

    await this.repository.saveWorkOrderHistory(
      this.workflow.createHistory(task.tenantId, task.workOrderId, StandardEventType.AssignmentPerformed, {
        fromUserId: input.byUserId,
        reason: input.reason,
        metadata: {
          taskId,
          cause: input.cause,
          targetUserId: targetUser.id,
          loadScore: decision?.log?.loadScore ?? null,
          wasIdle: decision?.log?.wasIdle ?? null,
          wasPreempted: decision?.log?.wasPreempted ?? null,
        },
      }),
    );

    workOrder.reassignmentCount += 1;
    workOrder.version += 1;
    workOrder.status = WorkOrderStatus.Assigned;
    await this.repository.saveWorkOrder(workOrder);

    void this.eventBus.publish({
      tenantId: task.tenantId,
      eventType: StandardEventType.AssignmentPerformed,
      sourceSystem: 'Internal',
      payload: {
        taskId,
        workOrderId: task.workOrderId,
        selectedUserId: targetUser.id,
        cause: input.cause,
        wasPreempted: decision?.log?.wasPreempted ?? null,
        taskName: task.name,
        workOrderTitle: workOrder.title ?? null,
        assetId: task.assetId ?? null,
      },
    });

    return decision || { assignment, selectedUser: targetUser };
  }

  async bulkReassignTasks(input: BulkReassignTasksRequest): Promise<any> {
    const tenantId = this.tenantId;
    const targetUser = await this.workforceRepo.findUserById(tenantId, input.targetUserId);
    if (!targetUser) throw new EntityNotFoundError('User', input.targetUserId);

    const results = [];
    for (const taskId of input.taskIds) {
      try {
        const task = await this.getTask(tenantId, taskId);
        // We will just call our modified reassignTask internally for each task
        const result = await this.reassignTask(taskId, {
          targetUserId: input.targetUserId,
          byUserId: input.byUserId,
          expectedVersion: task.version,
          cause: 'unable_to_fix',
          reason: input.reason || 'Bulk reassignment',
        });
        results.push({ taskId, success: true, result });
      } catch (err: any) {
        results.push({ taskId, success: false, error: err.message });
      }
    }
    return { results };
  }

  async approveWorkOrder(workOrderId: string, input: ApproveWorkOrderRequest) {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);

    const { workOrder: updatedWorkOrder, history } = this.workflow.approveWorkOrder(workOrder, {
      byUserId: input.byUserId as string,
      reason: input.reason,
      expectedVersion: workOrder.version,
    });

    await this.repository.saveWorkOrderHistory(history);
    await this.repository.saveWorkOrder(updatedWorkOrder);
    await this.audit.record({
      entityType: 'WORK_ORDER',
      entityId: updatedWorkOrder.id,
      action: 'APPROVED',
      newValue: {
        status: updatedWorkOrder.status,
        approvedAt: updatedWorkOrder.approvedAt?.toISOString() ?? null,
      },
      context: {
        tenantId: updatedWorkOrder.tenantId,
        performedBy: input.byUserId as string,
        reason: input.reason ?? 'Work order approved',
      },
    });

    return updatedWorkOrder;
  }

  async cancelWorkOrder(workOrderId: string, input: RevokeWorkOrderRequest) {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);

    const { workOrder: updatedWorkOrder, history } = this.workflow.cancelWorkOrder(workOrder, {
      byUserId: input.byUserId as string,
      reason: input.reason,
      expectedVersion: workOrder.version,
    });

    await this.repository.saveWorkOrderHistory(history);
    await this.repository.saveWorkOrder(updatedWorkOrder);
    await this.audit.record({
      entityType: 'WORK_ORDER',
      entityId: updatedWorkOrder.id,
      action: 'CANCELLED',
      newValue: {
        status: updatedWorkOrder.status,
      },
      context: {
        tenantId: updatedWorkOrder.tenantId,
        performedBy: input.byUserId as string,
        reason: input.reason ?? 'Work order cancelled',
      },
    });

    return updatedWorkOrder;
  }

  async createInspection(workOrderId: string, input: CreateInspectionRequest) {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);
    const inspectionId = createId();
    const items: InspectionItem[] = input.items.map((item) => ({
      id: createId(),
      tenantId: workOrder.tenantId,
      inspectionId,
      name: item.name,
      status: item.status,
    }));

    const inspection: Inspection = {
      id: inspectionId,
      tenantId: workOrder.tenantId,
      workOrderId,
      assetId: input.assetId,
      inspectorId: input.inspectorId,
      inspectedAt: new Date(),
      status: input.status,
      items,
      remarks: input.remarks,
    };

    const saved = await this.repository.saveInspection(inspection, items);
    await this.repository.saveWorkOrderHistory(
      this.workflow.createHistory(workOrder.tenantId, workOrder.id, 'InspectionCreated', {
        fromUserId: input.inspectorId,
        reason: input.remarks,
        metadata: {
          inspectionId: inspection.id,
          status: inspection.status,
          itemCount: items.length,
        },
      }),
    );

    await this.audit.record({
      entityType: 'INSPECTION',
      entityId: inspection.id,
      action: 'CREATED',
      newValue: {
        status: inspection.status,
        remarks: inspection.remarks ?? null,
        itemCount: items.length,
      },
      context: {
        tenantId: workOrder.tenantId,
        performedBy: input.inspectorId,
        reason: input.remarks ?? 'Inspection recorded',
      },
    });

    return saved;
  }

  async listInspections(workOrderId: string) {
    const tenantId = this.tenantId;
    await this.getWorkOrder(tenantId, workOrderId);
    return this.repository.listInspections(tenantId, workOrderId);
  }

  private async getWorkOrder(tenantId: string, workOrderId: string): Promise<WorkOrder> {
    const found = await this.repository.findById(tenantId, workOrderId);
    if (!found) {
      throw new NotFoundException(`WorkOrder with ID ${workOrderId} not found`);
    }
    return found;
  }

  private async getTask(tenantId: string, taskId: string): Promise<WoTask> {
    const task = await this.taskRepo.findTaskById(tenantId, taskId);
    if (!task) throw new EntityNotFoundError('Task', taskId);
    return task;
  }

  async getActivityFeed() {
    const tenantId = this.tenantId;
    const history = await this.repository.listRecentHistory(tenantId, 15);
    return history.map((h) => ({
      id: h.id,
      type: h.eventType,
      userId: h.fromUserId || 'system',
      timestamp: h.timestamp,
      workOrderId: h.workOrderId,
      metadata: h.metadata,
    }));
  }

  async getWorkOrderById(workOrderId: string) {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);
    const tasks = await this.taskRepo.listTasksByWorkOrder(tenantId, workOrderId);
    const history = await this.repository.listWorkOrderHistory(tenantId, workOrderId);
    const detail: WorkOrder & { tasks: WoTask[]; history: WorkOrderHistory[]; breakdownReasonName?: string } = {
      ...workOrder,
      tasks,
      history,
    };
    if (!workOrder.breakdownReasonId) {
      return detail;
    }
    // A deactivated reason still names what happened, so its name is shown.
    const breakdownReason = await this.breakdownReasonRepo.findById(tenantId, workOrder.breakdownReasonId);
    if (breakdownReason) {
      detail.breakdownReasonName = breakdownReason.name;
    }
    return detail;
  }

  async reviewWorkOrder(workOrderId: string, input: ReviewWorkOrderRequest) {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);

    const { workOrder: updatedWorkOrder, history } = this.workflow.reviewWorkOrder(workOrder, {
      byUserId: input.byUserId as string,
      rating: input.rating,
      reviewComment: input.reviewComment,
      expectedVersion: workOrder.version,
    });

    await this.repository.saveWorkOrderHistory(history);
    await this.repository.saveWorkOrder(updatedWorkOrder);

    await this.audit.record({
      entityType: 'WORK_ORDER',
      entityId: updatedWorkOrder.id,
      action: 'REVIEWED',
      newValue: {
        ...(updatedWorkOrder.reviewRating ? { rating: updatedWorkOrder.reviewRating } : {}),
        ...(updatedWorkOrder.reviewComment ? { reviewComment: updatedWorkOrder.reviewComment } : {}),
      },
      context: {
        tenantId: updatedWorkOrder.tenantId,
        performedBy: input.byUserId as string,
        reason: `Rated ${input.rating}/5`,
      },
    });

    return updatedWorkOrder;
  }

  async reopenWorkOrder(workOrderId: string, input: ReopenWorkOrderRequest) {
    const tenantId = this.tenantId;
    const workOrder = await this.getWorkOrder(tenantId, workOrderId);

    const { workOrder: updatedWorkOrder, history } = this.workflow.reopenWorkOrder(workOrder, {
      byUserId: input.byUserId as string,
      reason: input.reason,
      expectedVersion: workOrder.version,
    });

    await this.repository.saveWorkOrderHistory(history);
    await this.repository.saveWorkOrder(updatedWorkOrder);

    // Reset all task statuses back to assigned
    const tasks = await this.taskRepo.listTasksByWorkOrder(tenantId, workOrderId);
    for (const task of tasks) {
      if (task.status === WoTaskStatus.Completed) {
        await this.taskRepo.saveTask({
          ...task,
          status: WoTaskStatus.Assigned,
          completedAt: undefined,
          actualDuration: undefined,
          slaBreached: false,
          version: task.version + 1,
        });
      }
    }

    await this.audit.record({
      entityType: 'WORK_ORDER',
      entityId: updatedWorkOrder.id,
      action: 'REOPENED',
      newValue: { status: updatedWorkOrder.status },
      context: {
        tenantId: updatedWorkOrder.tenantId,
        performedBy: input.byUserId as string,
        reason: input.reason,
      },
    });

    void this.eventBus.publish({
      tenantId: tenantId,
      eventType: StandardEventType.WorkOrderReopened,
      sourceSystem: 'Internal',
      payload: {
        workOrderId: updatedWorkOrder.id,
        reason: input.reason,
        byUserId: input.byUserId as string,
      },
    });

    return updatedWorkOrder;
  }

  async getAssignedTasks(userId: string) {
    const tenantId = this.tenantId;
    const tasks = await this.taskRepo.listTasksByAssignedUser(tenantId, userId);

    // Enrich tasks with work order info
    const enrichedTasks = await Promise.all(
      tasks.map(async (task) => {
        const workOrder = await this.repository.findById(tenantId, task.workOrderId);
        const workOrderAssets = await this.repository.listWorkOrderAssetsByWorkOrderId(tenantId, task.workOrderId);
        return {
          ...task,
          workOrderTitle: workOrder?.title,
          workOrderType: workOrder?.type,
          workOrderPriority: workOrder?.priority,
          workOrderCreatedBy: workOrder?.createdBy,
          // Lets the app match a scanned asset to the technician's open task.
          workOrderAssetIds: workOrderAssets.map((a) => a.assetId),
        };
      }),
    );

    return enrichedTasks;
  }

  async requestParts(taskId: string, input: TransitionTaskRequest) {
    const tenantId = this.tenantId;
    const task = await this.getTask(tenantId, taskId);

    // Transition to WaitingForParts status
    const updatedTask: WoTask = {
      ...task,
      status: WoTaskStatus.WaitingForParts,
      isPaused: true,
      pauseReason: input.reason ?? 'Waiting for spare parts',
      version: task.version + 1,
    };

    await this.taskRepo.saveTask(updatedTask);
    await this.repository.saveWorkOrderHistory(
      this.workflow.createHistory(task.tenantId, task.workOrderId, 'TaskWaitingForParts', {
        fromUserId: input.byUserId as string,
        reason: input.reason,
        metadata: { taskId },
      }),
    );

    return { task: updatedTask };
  }
}

/** Keeps the order of the rows inside each group. */
function groupByWorkOrder<Row extends { workOrderId: string }>(rows: Row[]): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const group = groups.get(row.workOrderId) ?? [];
    group.push(row);
    groups.set(row.workOrderId, group);
  }
  return groups;
}
