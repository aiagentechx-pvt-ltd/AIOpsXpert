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
  WorkOrderPriority
} from '@aiopsxpert/domain';
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, beforeEach, vi } from 'vitest';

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
