import { vi } from 'vitest';
import {
  BreakdownReasonRepository,
  DowntimeRepository,
  EventBus,
  ProcurementRepository,
  TaskRepository,
  TenantContext,
  WorkforceRepository,
  WorkOrderRepository,
  WoTypePolicyRepository,
} from '@aiopsxpert/domain';
import { InventoryService } from '@aiopsxpert/inventory';
import { WorkflowEngine } from '@aiopsxpert/workflow';
import { AppAuditService } from '../audit/app-audit.service';
import { WorkOrderService } from './work-order.service';

// Shared by the specs here. The `.test.ts` name keeps this file out of the API build, and the test runner collects only `*.spec.ts`.

// A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
  return implemented as T;
}

/** The real service and workflow engine for tenant-a, over the given doubles. */
export function serviceWith(doubles: {
  workOrderRepo: Partial<WorkOrderRepository>;
  taskRepo?: Partial<TaskRepository>;
  workforceRepo?: Partial<WorkforceRepository>;
  procurementRepo?: Partial<ProcurementRepository>;
  woTypePolicyRepo?: Partial<WoTypePolicyRepository>;
  downtimeRepo?: Partial<DowntimeRepository>;
  audit?: AppAuditService;
  breakdownReasonRepo?: Partial<BreakdownReasonRepository>;
  inventoryService?: Partial<InventoryService>;
  eventBus?: Partial<EventBus>;
}): WorkOrderService {
  return new WorkOrderService(
    stub(doubles.workOrderRepo),
    new WorkflowEngine(),
    stub(), // assignmentEngine
    doubles.audit ?? stub({ record: vi.fn() }),
    stub(doubles.eventBus ?? { publish: vi.fn() }),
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
    new TenantContext('tenant-a'),
  );
}
