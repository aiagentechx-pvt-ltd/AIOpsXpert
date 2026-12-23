import { WorkOrderService } from './work-order.service';
import { 
  WorkOrderRepository, 
  TaskRepository, 
  WorkforceRepository,
  TenantContext,
  WORK_ORDER_REPOSITORY,
  TASK_REPOSITORY,
  WORKFORCE_REPOSITORY,
  WORKFLOW_ENGINE,
  ASSIGNMENT_ENGINE,
  AUDIT_ENGINE,
  EVENT_BUS,
  PROCUREMENT_REPOSITORY,
  CALENDAR_REPOSITORY,
  ASSIGNMENT_RULE_REPOSITORY,
  ASSET_REPOSITORY,
  SKILL_REPOSITORY,
  WorkOrderStatus,
  WorkOrderType,
  WorkOrderPriority,
  InspectionStatus,
  WorkOrder,
  WorkOrderAsset,
  WoTaskAssignment,
  Inspection,
  InspectionItem,
  DowntimeRecord,
  ProcurementRepository,
  WoTypePolicyRepository,
  DowntimeRepository,
  AuditLog,
  AuditLogRepository,
  BreakdownReason,
  BreakdownReasonRepository,
  EntityNotFoundError,
  UserRole,
  ValidationError,
  WoTask,
  WoTaskStatus,
  WorkOrderHistory
} from '@aiopsxpert/domain';
import { AuditEngine } from '@aiopsxpert/audit';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import { BREAKDOWN_REASON_RECORDED, MissingBreakdownReasonError, WorkflowEngine } from '@aiopsxpert/workflow';
import { InventoryService } from '@aiopsxpert/inventory';

const noBreakdownReasons: BreakdownReasonRepository = {
  listByTenant: async () => [],
  listActiveByTenant: async () => [],
  findById: async () => null,
  findByIds: async () => [],
  save: async (reason) => reason
};

describe('WorkOrderService Tenant Isolation', () => {
  let service: WorkOrderService;
  let workOrderRepo: any;
  let taskRepo: any;
  let tenantContext: TenantContext;

  beforeEach(async () => {
    workOrderRepo = {
      findById: vi.fn(),
      listWorkOrders: vi.fn(),
      saveWorkOrder: vi.fn(),
      countActiveWorkOrders: vi.fn(),
      countSlaWarnings: vi.fn(),
      listActiveWorkOrdersForDashboard: vi.fn(),
      listWorkOrderHistory: vi.fn().mockResolvedValue([])
    };

    taskRepo = {
      findTaskById: vi.fn(),
      listTasksByWorkOrder: vi.fn()
    };

    tenantContext = new TenantContext('tenant-a');

    service = new WorkOrderService(
      workOrderRepo,
      {} as any, // workflow
      {} as any, // assignmentEngine
      { record: vi.fn() } as any, // audit
      { publish: vi.fn() } as any, // eventBus
      taskRepo,
      {} as any, // workforceRepo
      {} as any, // procurementRepo
      {} as any, // calendarRepo
      {} as any, // assignmentRuleRepo
      {} as any, // assetRepo
      {} as any, // skillRepo
      {} as any, // automationRuleRepo
      {} as any, // automationEngine
      {} as any, // inventoryService
      {} as any, // woTypePolicyRepo
      {} as any, // downtimeRepo
      noBreakdownReasons,
      tenantContext
    );
  });

  it('should fetch work orders only for the current tenant', async () => {
    const mockWo = { id: 'wo-1', tenantId: 'tenant-a', siteId: 'site-a', status: WorkOrderStatus.Created };
    workOrderRepo.listWorkOrders.mockResolvedValue([mockWo]);

    const result = await service.listWorkOrders();

    expect(workOrderRepo.listWorkOrders).toHaveBeenCalledWith('tenant-a');
    expect(result[0].id).toBe('wo-1');
  });

  it('includes the work order asset on assigned tasks so the app can match a scanned asset', async () => {
    taskRepo.listTasksByAssignedUser = vi.fn().mockResolvedValue([{ id: 't-1', workOrderId: 'wo-1', tenantId: 'tenant-a' }]);
    workOrderRepo.findById.mockResolvedValue({ id: 'wo-1', title: 'Loom 4', createdBy: 'u-0' });
    workOrderRepo.listWorkOrderAssetsByWorkOrderId = vi.fn().mockResolvedValue([
      { id: 'woa-1', workOrderId: 'wo-1', assetId: 'asset-7' },
      { id: 'woa-2', workOrderId: 'wo-1', assetId: 'asset-8' },
    ]);

    const [task] = await service.getAssignedTasks('iam-user-1');

    expect(workOrderRepo.listWorkOrderAssetsByWorkOrderId).toHaveBeenCalledWith('tenant-a', 'wo-1');
    expect(task).toMatchObject({ id: 't-1', workOrderTitle: 'Loom 4', workOrderAssetIds: ['asset-7', 'asset-8'] });
  });

  it('publishes task and work order names with AssignmentPerformed on reassignment', async () => {
    const publish = vi.fn();
    const task = { id: 't-1', tenantId: 'tenant-a', workOrderId: 'wo-1', name: 'Replace belt', assetId: 'asset-7', version: 1, assignedRole: 'mechanic' };
    taskRepo.findTaskById.mockResolvedValue(task);
    taskRepo.saveTask = vi.fn();
    taskRepo.saveAssignment = vi.fn();
    workOrderRepo.findById.mockResolvedValue({ id: 'wo-1', tenantId: 'tenant-a', title: 'Loom 4', reassignmentCount: 0, version: 1 });
    workOrderRepo.saveWorkOrderHistory = vi.fn();
    service = new WorkOrderService(
      workOrderRepo,
      { validateReassignment: vi.fn(), createHistory: vi.fn(() => ({})) } as any,
      {} as any,
      { record: vi.fn() } as any,
      { publish } as any,
      taskRepo,
      { findUserById: vi.fn().mockResolvedValue({ id: 'iam-user-2' }) } as any,
      {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any,
      noBreakdownReasons,
      tenantContext
    );

    await service.reassignTask('t-1', { targetUserId: 'iam-user-2', byUserId: 'iam-user-0', cause: 'manual' } as any);

    expect(publish).toHaveBeenCalledWith(expect.objectContaining({
      eventType: 'AssignmentPerformed',
      payload: expect.objectContaining({
        taskId: 't-1',
        selectedUserId: 'iam-user-2',
        taskName: 'Replace belt',
        workOrderTitle: 'Loom 4',
        assetId: 'asset-7',
      }),
    }));
  });

  it('should throw NotFound if work order belongs to another tenant', async () => {
    // Current tenant is tenant-a, but repository returns nothing for tenant-a
    workOrderRepo.findById.mockResolvedValue(null);

    await expect(service.getWorkOrderById('wo-other-tenant'))
      .rejects.toThrow(NotFoundException);
    
    expect(workOrderRepo.findById).toHaveBeenCalledWith('tenant-a', 'wo-other-tenant');
  });
});

describe('WorkOrderService rows it saves', () => {
  const tenantContext = new TenantContext('tenant-a');
  const existingWorkOrder: WorkOrder = {
    id: 'wo-1',
    tenantId: 'tenant-a',
    siteId: 'site-1',
    type: WorkOrderType.Breakdown,
    priority: WorkOrderPriority.High,
    status: WorkOrderStatus.Assigned,
    title: 'Loom 4',
    createdBy: 'user-1',
    createdAt: new Date(),
    reassignmentCount: 0,
    progressPercentage: 0,
    version: 1
  };

  // A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  function serviceWith(doubles: {
    workOrderRepo: Partial<WorkOrderRepository>;
    taskRepo?: Partial<TaskRepository>;
    workforceRepo?: Partial<WorkforceRepository>;
    procurementRepo?: Partial<ProcurementRepository>;
    woTypePolicyRepo?: Partial<WoTypePolicyRepository>;
    downtimeRepo?: Partial<DowntimeRepository>;
    audit?: AppAuditService;
    breakdownReasonRepo?: Partial<BreakdownReasonRepository>;
    inventoryService?: Partial<InventoryService>;
  }): WorkOrderService {
    return new WorkOrderService(
      stub(doubles.workOrderRepo),
      new WorkflowEngine(),
      stub(), // assignmentEngine
      doubles.audit ?? stub({ record: vi.fn() }),
      stub({ publish: vi.fn() }), // eventBus
      stub(doubles.taskRepo),
      stub(doubles.workforceRepo),
      stub(doubles.procurementRepo),
      stub(), // calendarRepo
      stub(), // assignmentRuleRepo
      stub(), // assetRepo
      stub(), // skillRepo
      stub(), // automationRuleRepo
      stub(), // automationEngine
      stub(doubles.inventoryService),
      stub(doubles.woTypePolicyRepo),
      stub(doubles.downtimeRepo),
      stub(doubles.breakdownReasonRepo),
      tenantContext
    );
  }

  it('#139 TC2 work-order module rows get uuid ids: asset link and downtime of a new breakdown', async () => {
    const saveWorkOrderAsset = vi.fn(async (link: WorkOrderAsset) => link);
    const saveDowntime = vi.fn(async (record: DowntimeRecord) => record);
    const service = serviceWith({
      workOrderRepo: { saveWorkOrder: vi.fn(async (workOrder: WorkOrder) => workOrder), saveWorkOrderAsset, saveWorkOrderHistory: vi.fn() },
      downtimeRepo: { findActiveByAssetId: vi.fn().mockResolvedValue(null), save: saveDowntime },
      procurementRepo: { findContractsByAsset: vi.fn().mockResolvedValue([]) },
      woTypePolicyRepo: { findByTenantAndType: vi.fn().mockResolvedValue({ autoCloseDowntime: true }) }
    });

    await service.createWorkOrder({
      siteId: 'site-1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      createdBy: 'user-1',
      assetIds: ['asset-7']
    });

    expect(isUuid(saveWorkOrderAsset.mock.calls[0][0].id)).toBe(true);
    expect(isUuid(saveDowntime.mock.calls[0][0].id)).toBe(true);
  });

  it('#139 TC2 work-order module rows get uuid ids: assignment from a manual reassignment', async () => {
    const saveAssignment = vi.fn(async (assignment: WoTaskAssignment) => assignment);
    const service = serviceWith({
      workOrderRepo: { findById: vi.fn().mockResolvedValue({ ...existingWorkOrder }), saveWorkOrder: vi.fn(), saveWorkOrderHistory: vi.fn() },
      taskRepo: {
        findTaskById: vi.fn().mockResolvedValue({ id: 't-1', tenantId: 'tenant-a', workOrderId: 'wo-1', version: 1, assignedRole: 'mechanic' }),
        saveTask: vi.fn(),
        saveAssignment
      },
      workforceRepo: { findUserById: vi.fn().mockResolvedValue({ id: 'iam-user-2' }) }
    });

    await service.reassignTask('t-1', { targetUserId: 'iam-user-2', byUserId: 'iam-user-0', cause: 'unable_to_fix', expectedVersion: 1 });

    expect(isUuid(saveAssignment.mock.calls[0][0].id)).toBe(true);
  });

  it('#139 TC2 work-order module rows get uuid ids: inspection and its items', async () => {
    const saveInspection = vi.fn(async (inspection: Inspection, items: InspectionItem[]) => ({ inspection, items }));
    const service = serviceWith({
      workOrderRepo: { findById: vi.fn().mockResolvedValue({ ...existingWorkOrder }), saveInspection, saveWorkOrderHistory: vi.fn() }
    });

    await service.createInspection('wo-1', {
      workOrderId: 'wo-1',
      assetId: 'asset-7',
      inspectorId: 'user-1',
      status: InspectionStatus.Passed,
      items: [{ name: 'Belt tension', status: InspectionStatus.Passed }]
    });

    const [inspection, items] = saveInspection.mock.calls[0];
    expect(isUuid(inspection.id)).toBe(true);
    expect(items.every((item) => isUuid(item.id))).toBe(true);
  });

  class UnreachableAuditLogRepository extends InMemoryAuditLogRepository {
    override async save(): Promise<AuditLog> {
      throw new Error('audit store unreachable');
    }
  }

  type AuditedChange = {
    entityType: string;
    action: string;
    statusBefore: WorkOrderStatus;
    change: (service: WorkOrderService) => Promise<unknown>;
  };

  const auditedChanges: AuditedChange[] = [
    {
      entityType: 'WORK_ORDER',
      action: 'CREATED',
      statusBefore: WorkOrderStatus.Created,
      change: (service) =>
        service.createWorkOrder({ siteId: 'site-1', type: WorkOrderType.Breakdown, priority: WorkOrderPriority.High, createdBy: 'user-1' })
    },
    {
      entityType: 'WORK_ORDER',
      action: 'APPROVED',
      statusBefore: WorkOrderStatus.Completed,
      change: (service) => service.approveWorkOrder('wo-1', { byUserId: 'user-1' })
    },
    {
      entityType: 'WORK_ORDER',
      action: 'CANCELLED',
      statusBefore: WorkOrderStatus.Assigned,
      change: (service) => service.cancelWorkOrder('wo-1', { byUserId: 'user-1' })
    },
    {
      entityType: 'WORK_ORDER',
      action: 'REVIEWED',
      statusBefore: WorkOrderStatus.Approved,
      change: (service) => service.reviewWorkOrder('wo-1', { byUserId: 'user-1', rating: 4 })
    },
    {
      entityType: 'WORK_ORDER',
      action: 'REOPENED',
      statusBefore: WorkOrderStatus.Completed,
      change: (service) => service.reopenWorkOrder('wo-1', { byUserId: 'user-1', reason: 'Belt slipped again' })
    },
    {
      entityType: 'INSPECTION',
      action: 'CREATED',
      statusBefore: WorkOrderStatus.Completed,
      change: (service) =>
        service.createInspection('wo-1', { workOrderId: 'wo-1', assetId: 'asset-7', inspectorId: 'user-1', status: InspectionStatus.Passed, items: [] })
    }
  ];

  function serviceAuditingTo(auditLogRepo: AuditLogRepository, statusBefore: WorkOrderStatus): WorkOrderService {
    return serviceWith({
      workOrderRepo: {
        findById: vi.fn().mockResolvedValue({ ...existingWorkOrder, status: statusBefore }),
        saveWorkOrder: vi.fn(async (workOrder: WorkOrder) => workOrder),
        saveWorkOrderHistory: vi.fn(),
        saveInspection: vi.fn(async (inspection: Inspection, items: InspectionItem[]) => ({ inspection, items }))
      },
      taskRepo: { listTasksByWorkOrder: vi.fn().mockResolvedValue([]) },
      woTypePolicyRepo: { findByTenantAndType: vi.fn().mockResolvedValue(null) },
      audit: new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine())
    });
  }

  it.each(auditedChanges)('#73 TC1 a work order change fails when its audit row cannot be saved: $entityType $action', async ({ statusBefore, change }) => {
    const service = serviceAuditingTo(new UnreachableAuditLogRepository(), statusBefore);

    await expect(change(service)).rejects.toThrow('audit store unreachable');
  });

  it.each(auditedChanges)('#73 TC2 a work order change saves its audit row for the signed-in tenant: $entityType $action', async ({ entityType, action, statusBefore, change }) => {
    const auditLogRepo = new InMemoryAuditLogRepository();
    const service = serviceAuditingTo(auditLogRepo, statusBefore);

    await change(service);

    expect(auditLogRepo.saved).toHaveLength(1);
    expect(auditLogRepo.saved[0]).toMatchObject({ tenantId: 'tenant-a', userId: 'user-1', entityType, action });
  });

  const breakdownReasons: BreakdownReason[] = [
    { id: 'reason-belt', tenantId: 'tenant-a', name: 'Belt snapped', isActive: true, version: 1 },
    { id: 'reason-motor', tenantId: 'tenant-a', name: 'Motor failure', isActive: true, version: 1 },
    { id: 'reason-sensor', tenantId: 'tenant-a', name: 'Old sensor fault', isActive: false, version: 2 },
    { id: 'reason-b-gearbox', tenantId: 'tenant-b', name: 'Gearbox jammed', isActive: true, version: 1 }
  ];

  const taskInProgress: WoTask = {
    id: 't-1',
    tenantId: 'tenant-a',
    workOrderId: 'wo-1',
    taskTemplateId: 'template-1',
    name: 'Replace belt',
    status: WoTaskStatus.InProgress,
    slaMinutes: 60,
    assignedRole: UserRole.Mechanic,
    estimatedDurationMinutes: 30,
    slaBreached: false,
    isPaused: false,
    pauseCount: 0,
    requiresLoto: false,
    lotoStatus: 'pending',
    version: 1
  };

  /** A service whose repositories hold one work order (by default a breakdown in progress) and tenant-a's reasons, recording what it saves. */
  function serviceWithBreakdownReasons(workOrder: Partial<WorkOrder> = {}) {
    const auditLogRepo = new InMemoryAuditLogRepository();
    const saveWorkOrder = vi.fn(async (saved: WorkOrder) => saved);
    const saveWorkOrderHistory = vi.fn(async (history: WorkOrderHistory) => history);
    const saveTask = vi.fn(async (task: WoTask) => task);
    const consumePart = vi.fn();
    const findReason = async (tenantId: string, id: string) =>
      breakdownReasons.find((reason) => reason.tenantId === tenantId && reason.id === id) ?? null;
    const service = serviceWith({
      workOrderRepo: {
        findById: vi.fn().mockResolvedValue({ ...existingWorkOrder, status: WorkOrderStatus.InProgress, ...workOrder }),
        saveWorkOrder,
        saveWorkOrderHistory,
        listWorkOrderHistory: vi.fn().mockResolvedValue([]),
        listWorkOrderAssetsByWorkOrderId: vi.fn().mockResolvedValue([])
      },
      taskRepo: {
        findTaskById: vi.fn().mockResolvedValue({ ...taskInProgress }),
        saveTask,
        listTasksByWorkOrder: vi.fn().mockResolvedValue([{ ...taskInProgress, status: WoTaskStatus.Completed }])
      },
      woTypePolicyRepo: { findByTenantAndType: vi.fn().mockResolvedValue(null) },
      breakdownReasonRepo: { findById: findReason },
      inventoryService: { consumePart },
      audit: new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine())
    });
    const reasonHistory = () =>
      saveWorkOrderHistory.mock.calls.map(([history]) => history).filter((history) => history.eventType === BREAKDOWN_REASON_RECORDED);
    const reasonAuditRows = () => auditLogRepo.saved.filter((row) => row.action === 'BREAKDOWN_REASON_RECORDED');
    return { service, auditLogRepo, saveWorkOrder, saveWorkOrderHistory, saveTask, consumePart, reasonHistory, reasonAuditRows };
  }

  const raiseWorkOrder = (service: WorkOrderService, breakdownReasonId: string, type = WorkOrderType.Breakdown) =>
    service.createWorkOrder({ siteId: 'site-1', type, priority: WorkOrderPriority.High, createdBy: 'user-1', breakdownReasonId });

  // A completion photo is required on breakdowns, so every completion carries one; the spare part shows
  // whether stock was taken.
  const completeTask = (service: WorkOrderService, breakdownReasonId?: string) =>
    service.completeTask('t-1', { byUserId: 'user-1', photoUrls: ['photo-1'], partsConsumed: [{ partId: 'part-belt', quantity: 1 }], breakdownReasonId });

  it('#83 TC1 a breakdown raised with a reason keeps it', async () => {
    const { service, saveWorkOrder, reasonHistory, reasonAuditRows } = serviceWithBreakdownReasons();

    await raiseWorkOrder(service, 'reason-belt');

    expect(saveWorkOrder.mock.calls[0][0].breakdownReasonId).toBe('reason-belt');
    expect(reasonHistory()).toHaveLength(1);
    expect(reasonHistory()[0].metadata).toEqual({ previousBreakdownReasonId: null, breakdownReasonId: 'reason-belt' });
    expect(reasonAuditRows()).toHaveLength(1);
    expect(reasonAuditRows()[0]).toMatchObject({
      tenantId: 'tenant-a',
      userId: 'user-1',
      changes: { old: { breakdownReasonId: null }, new: { breakdownReasonId: 'reason-belt' } }
    });
  });

  it.each([
    { reasonId: 'reason-b-gearbox', from: 'another tenant' },
    { reasonId: 'reason-unknown', from: 'nowhere' }
  ])('#83 TC2 a reason from $from is not found, and nothing is saved', async ({ reasonId }) => {
    const raising = serviceWithBreakdownReasons();
    await expect(raiseWorkOrder(raising.service, reasonId)).rejects.toThrow(EntityNotFoundError);
    expect(raising.saveWorkOrder).not.toHaveBeenCalled();
    expect(raising.saveWorkOrderHistory).not.toHaveBeenCalled();
    expect(raising.auditLogRepo.saved).toHaveLength(0);

    const completing = serviceWithBreakdownReasons();
    await expect(completeTask(completing.service, reasonId)).rejects.toThrow(EntityNotFoundError);
    expect(completing.saveTask).not.toHaveBeenCalled();
    expect(completing.consumePart).not.toHaveBeenCalled();
    expect(completing.saveWorkOrder).not.toHaveBeenCalled();
    expect(completing.saveWorkOrderHistory).not.toHaveBeenCalled();
    expect(completing.auditLogRepo.saved).toHaveLength(0);
  });

  it('#83 TC3 a deactivated reason, or a reason on a maintenance order, is refused', async () => {
    const deactivated = serviceWithBreakdownReasons();
    await expect(raiseWorkOrder(deactivated.service, 'reason-sensor')).rejects.toThrow(ValidationError);
    expect(deactivated.saveWorkOrder).not.toHaveBeenCalled();
    expect(deactivated.auditLogRepo.saved).toHaveLength(0);

    const maintenanceRaised = serviceWithBreakdownReasons();
    await expect(raiseWorkOrder(maintenanceRaised.service, 'reason-belt', WorkOrderType.Maintenance)).rejects.toThrow(ValidationError);
    expect(maintenanceRaised.saveWorkOrder).not.toHaveBeenCalled();
    expect(maintenanceRaised.auditLogRepo.saved).toHaveLength(0);

    const maintenanceCompleted = serviceWithBreakdownReasons({ type: WorkOrderType.Maintenance });
    await expect(completeTask(maintenanceCompleted.service, 'reason-belt')).rejects.toThrow(ValidationError);
    expect(maintenanceCompleted.saveTask).not.toHaveBeenCalled();
    expect(maintenanceCompleted.consumePart).not.toHaveBeenCalled();
    expect(maintenanceCompleted.saveWorkOrder).not.toHaveBeenCalled();
    expect(maintenanceCompleted.auditLogRepo.saved).toHaveLength(0);
  });

  it('#83 TC4 the reason can be changed at completion', async () => {
    const { service, saveWorkOrder, reasonHistory, reasonAuditRows } = serviceWithBreakdownReasons({ breakdownReasonId: 'reason-belt' });

    await completeTask(service, 'reason-motor');

    expect(saveWorkOrder.mock.calls.at(-1)?.[0].breakdownReasonId).toBe('reason-motor');
    expect(reasonHistory()).toHaveLength(1);
    expect(reasonHistory()[0].metadata).toEqual({ previousBreakdownReasonId: 'reason-belt', breakdownReasonId: 'reason-motor' });
    expect(reasonAuditRows()).toHaveLength(1);
    expect(reasonAuditRows()[0].changes).toEqual({ old: { breakdownReasonId: 'reason-belt' }, new: { breakdownReasonId: 'reason-motor' } });
  });

  it('#83 TC5 a reason picked when raised satisfies the completion policy', async () => {
    const { service, saveTask, saveWorkOrder, reasonHistory } = serviceWithBreakdownReasons({ breakdownReasonId: 'reason-belt' });

    await completeTask(service);

    expect(saveTask.mock.calls[0][0].status).toBe(WoTaskStatus.Completed);
    expect(saveWorkOrder.mock.calls.at(-1)?.[0].breakdownReasonId).toBe('reason-belt');
    expect(reasonHistory()).toHaveLength(0);
  });

  it('#83 TC5 a breakdown with no reason still cannot be completed without one', async () => {
    const { service, saveTask } = serviceWithBreakdownReasons();

    await expect(completeTask(service)).rejects.toThrow(MissingBreakdownReasonError);
    expect(saveTask).not.toHaveBeenCalled();
  });

  it('#83 TC6 the detail shows the reason name, or nothing when unspecified', async () => {
    const withDeactivatedReason = serviceWithBreakdownReasons({ breakdownReasonId: 'reason-sensor' });
    const detail = await withDeactivatedReason.service.getWorkOrderById('wo-1');
    expect(detail.breakdownReasonName).toBe('Old sensor fault');

    const unspecified = serviceWithBreakdownReasons();
    const unspecifiedDetail = await unspecified.service.getWorkOrderById('wo-1');
    expect(unspecifiedDetail).not.toHaveProperty('breakdownReasonName');
  });
});
