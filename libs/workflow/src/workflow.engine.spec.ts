import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import { TaskTemplateDependency, UserRole, WoTaskStatus, WorkOrderPriority, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';
import { CircularDependencyError, WorkflowEngine, createDefaultChecklist, DEFAULT_WO_TYPE_POLICIES, MissingBreakdownReasonError, MissingCompletionPhotoError, getDefaultPolicy, createPmChecklist, createQcoChecklist, createChecklistByType } from './index';

describe('WorkflowEngine', () => {
  const fixedNow = new Date('2026-04-30T10:00:00.000Z');
  const engine = new WorkflowEngine(() => fixedNow);

  it('creates a work order with append-only history', () => {
    const result = engine.createWorkOrder({
      tenantId: 'tenant_a',
      siteId: 'site_1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.Critical,
      createdBy: 'user_1'
    });

    expect(result.workOrder.version).toBe(1);
    expect(result.workOrder.reassignmentCount).toBe(0);
    expect(result.history.workOrderId).toBe(result.workOrder.id);
  });

  it('generates runtime tasks in dependency, group, sequence order', () => {
    const { checklist, tasks, dependencies } = createDefaultChecklist('tenant_a', 'cat_line');
    const generated = engine.generateTasks({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      checklistTemplate: checklist,
      taskTemplates: tasks,
      dependencies,
      assetIds: ['asset_1']
    });

    expect(generated.map((task) => task.name)).toEqual([
      'Inspect asset and confirm fault',
      'Isolate energy source',
      'Repair failed component',
      'Verify operation and close task'
    ]);
    expect(generated.every((task) => task.status === WoTaskStatus.Assigned)).toBe(true);
  });

  it('rejects circular task dependencies', () => {
    const { checklist, tasks } = createDefaultChecklist('tenant_a', 'cat_line');
    const dependencies: TaskTemplateDependency[] = [
      {
        id: 'dep_1',
        tenantId: 'tenant_a',
        taskTemplateId: tasks[0].id,
        dependsOnTaskTemplateId: tasks[1].id
      },
      {
        id: 'dep_2',
        tenantId: 'tenant_a',
        taskTemplateId: tasks[1].id,
        dependsOnTaskTemplateId: tasks[0].id
      }
    ];

    expect(() =>
      engine.generateTasks({
        tenantId: 'tenant_a',
        workOrderId: 'wo_1',
        checklistTemplate: checklist,
        taskTemplates: tasks,
        dependencies
      })
    ).toThrow(CircularDependencyError);
  });

  it('enforces optimistic version checks on task transitions', () => {
    const { checklist, tasks, dependencies } = createDefaultChecklist('tenant_a', 'cat_line');
    const [task] = engine.generateTasks({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      checklistTemplate: checklist,
      taskTemplates: tasks.filter((item) => item.assignedRole === UserRole.Mechanic),
      dependencies
    });

    const started = engine.startTask(task, { byUserId: 'user_1', expectedVersion: 1 });
    expect(started.task.status).toBe(WoTaskStatus.InProgress);
    expect(started.task.version).toBe(2);

    expect(() => engine.completeTask(started.task, { byUserId: 'user_1', expectedVersion: 1 })).toThrow(
      'expected version'
    );
  });

  it('enforces policy-driven draft status', () => {
    // Breakdown does NOT allow draft
    const breakdown = engine.createWorkOrder({
      tenantId: 'tenant_a',
      siteId: 'site_1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.Critical,
      createdBy: 'user_1',
      startAsDraft: true
    });
    expect(breakdown.workOrder.status).toBe(WorkOrderStatus.Created);

    // Maintenance ALLOWS draft
    const maintenance = engine.createWorkOrder({
      tenantId: 'tenant_a',
      siteId: 'site_1',
      type: WorkOrderType.Maintenance,
      priority: WorkOrderPriority.Low,
      createdBy: 'user_1',
      startAsDraft: true
    });
    expect(maintenance.workOrder.status).toBe(WorkOrderStatus.Draft);
  });

  it('enforces completion evidence for breakdowns', () => {
    const { checklist, tasks, dependencies } = createDefaultChecklist('tenant_a', 'cat_1');
    const [task] = engine.generateTasks({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      checklistTemplate: checklist,
      taskTemplates: tasks,
      dependencies
    });

    const started = engine.startTask(task, { byUserId: 'u1', expectedVersion: 1 });
    const policy = DEFAULT_WO_TYPE_POLICIES[WorkOrderType.Breakdown];

    // Missing reason
    expect(() => engine.completeTask(started.task, { 
      byUserId: 'u1', 
      expectedVersion: 2, 
      policy 
    })).toThrow(MissingBreakdownReasonError);

    // Missing photo
    expect(() => engine.completeTask(started.task, { 
      byUserId: 'u1', 
      expectedVersion: 2, 
      policy,
      actualBreakdownReason: 'Failed motor'
    })).toThrow(MissingCompletionPhotoError);

    // Success with both
    const completed = engine.completeTask(started.task, { 
      byUserId: 'u1', 
      expectedVersion: 2, 
      policy,
      actualBreakdownReason: 'Failed motor',
      photoUrls: ['http://storage.com/photo.jpg']
    });
    expect(completed.task.status).toBe(WoTaskStatus.Completed);
  });

  it('getDefaultPolicy returns correct defaults for each WorkOrderType', () => {
    expect(getDefaultPolicy(WorkOrderType.Breakdown).allowDraftStatus).toBe(false);
    expect(getDefaultPolicy(WorkOrderType.Maintenance).allowDraftStatus).toBe(true);
    expect(getDefaultPolicy(WorkOrderType.Qco).allowDraftStatus).toBe(true);
  });

  it('createPmChecklist generates correct 4-task sequence', () => {
    const { checklist, tasks, dependencies } = createPmChecklist('tenant_a', 'cat_1');
    expect(checklist.operationType).toBe(WorkOrderType.Maintenance);
    expect(tasks.length).toBe(4);
    expect(dependencies.length).toBe(3);
    expect(tasks.map(t => t.name)).toEqual([
      'Review SOP/Procedure',
      'Perform preventive tasks',
      'Record meter readings',
      'Supervisor sign-off'
    ]);
  });

  it('createQcoChecklist generates correct 4-task sequence', () => {
    const { checklist, tasks, dependencies } = createQcoChecklist('tenant_a', 'cat_1');
    expect(checklist.operationType).toBe(WorkOrderType.Qco);
    expect(tasks.length).toBe(4);
    expect(dependencies.length).toBe(3);
    expect(tasks.map(t => t.name)).toEqual([
      'Prepare changeover tools',
      'Remove current tooling',
      'Install new tooling',
      'Run test piece and verify'
    ]);
  });

  it('createChecklistByType dispatches to correct factory', () => {
    const bd = createChecklistByType('tenant_a', 'cat_1', WorkOrderType.Breakdown);
    const pm = createChecklistByType('tenant_a', 'cat_1', WorkOrderType.Maintenance);
    const qco = createChecklistByType('tenant_a', 'cat_1', WorkOrderType.Qco);

    expect(bd.checklist.operationType).toBe(WorkOrderType.Breakdown);
    expect(pm.checklist.operationType).toBe(WorkOrderType.Maintenance);
    expect(qco.checklist.operationType).toBe(WorkOrderType.Qco);
  });

  it('completeTask succeeds without reason/photo when policy does not require them', () => {
    const { checklist, tasks, dependencies } = createPmChecklist('tenant_a', 'cat_1');
    const [task] = engine.generateTasks({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      checklistTemplate: checklist,
      taskTemplates: tasks,
      dependencies
    });

    const started = engine.startTask(task, { byUserId: 'u1', expectedVersion: 1 });
    const policy = DEFAULT_WO_TYPE_POLICIES[WorkOrderType.Maintenance];

    const completed = engine.completeTask(started.task, { 
      byUserId: 'u1', 
      expectedVersion: 2, 
      policy
    });
    expect(completed.task.status).toBe(WoTaskStatus.Completed);
  });

  it('#138 TC1 a new work order gets a uuid id', () => {
    const { workOrder } = engine.createWorkOrder({
      tenantId: 'tenant_a',
      siteId: 'site_1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      createdBy: 'user_1'
    });

    expect(isUuid(workOrder.id)).toBe(true);
  });

  it.each([WorkOrderType.Breakdown, WorkOrderType.Maintenance, WorkOrderType.Qco])(
    '#138 TC2 checklist, task template, dependency and task ids are uuids for a %s work order',
    (type) => {
      const { checklist, tasks, dependencies } = createChecklistByType('tenant_a', 'cat_1', type);
      const generated = engine.generateTasks({
        tenantId: 'tenant_a',
        workOrderId: 'wo_1',
        checklistTemplate: checklist,
        taskTemplates: tasks,
        dependencies
      });

      const ids = [
        checklist.id,
        ...tasks.map((template) => template.id),
        ...dependencies.map((dependency) => dependency.id),
        ...generated.map((task) => task.id)
      ];
      expect(ids.filter((id) => !isUuid(id))).toEqual([]);
    }
  );

  it('#138 TC3 history rows get uuid ids', () => {
    const created = engine.createWorkOrder({
      tenantId: 'tenant_a',
      siteId: 'site_1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      createdBy: 'user_1'
    });
    const cancelled = engine.cancelWorkOrder(created.workOrder, { byUserId: 'user_1', expectedVersion: 1 });

    expect(isUuid(created.history.id)).toBe(true);
    expect(isUuid(cancelled.history.id)).toBe(true);
  });

  describe('#81 TC6 completion needs a picked reason or the old free text when the policy asks for one', () => {
    const policy = { ...DEFAULT_WO_TYPE_POLICIES[WorkOrderType.Breakdown], requiresCompletionPhoto: false };

    function startedBreakdownTask() {
      const { checklist, tasks, dependencies } = createDefaultChecklist('tenant_a', 'cat_1');
      const [task] = engine.generateTasks({
        tenantId: 'tenant_a',
        workOrderId: 'wo_1',
        checklistTemplate: checklist,
        taskTemplates: tasks,
        dependencies
      });
      return engine.startTask(task, { byUserId: 'u1', expectedVersion: 1 }).task;
    }

    it('refuses completion with no reason at all', () => {
      expect(() => engine.completeTask(startedBreakdownTask(), { byUserId: 'u1', expectedVersion: 2, policy })).toThrow(MissingBreakdownReasonError);
    });

    it.each([
      ['a reason picked on this task', { breakdownReasonId: 'reason_motor' }],
      ["the work order's existing reason", { breakdownReasonId: 'reason_recorded_earlier' }],
      ['the old free text', { actualBreakdownReason: 'Failed motor' }]
    ])('completes with %s', (_label, evidence) => {
      const completed = engine.completeTask(startedBreakdownTask(), { byUserId: 'u1', expectedVersion: 2, policy, ...evidence });

      expect(completed.task.status).toBe(WoTaskStatus.Completed);
    });
  });
});
