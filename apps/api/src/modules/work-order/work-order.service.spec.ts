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

  it('should throw NotFound if work order belongs to another tenant', async () => {
    // Current tenant is tenant-a, but repository returns nothing for tenant-a
    workOrderRepo.findById.mockResolvedValue(null);

    await expect(service.getWorkOrderById('wo-other-tenant'))
      .rejects.toThrow(NotFoundException);
    
    expect(workOrderRepo.findById).toHaveBeenCalledWith('tenant-a', 'wo-other-tenant');
  });
});
