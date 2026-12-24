import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ValidationPipe } from '@nestjs/common';
import { CreateWorkOrderRequest } from '@aiopsxpert/api-contracts';
import { AuditEngine } from '@aiopsxpert/audit';
import { BreakdownReason, StandardEventType, WorkOrder, WorkOrderHistory } from '@aiopsxpert/domain';
import { BREAKDOWN_REASON_RECORDED } from '@aiopsxpert/workflow';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { WorkOrderController } from './work-order.controller';
import { serviceWith } from './work-order-service.test';

const beltSnapped: BreakdownReason = {
  id: '7b1e2c3d-0000-4000-8000-000000000001',
  tenantId: 'tenant-a',
  name: 'Belt snapped',
  isActive: true,
  version: 1
};

const breakdownRequest = { type: 'breakdown', priority: 'high', siteId: 'site-1', breakdownReasonId: beltSnapped.id };

/** The controller over the real service, recording the work orders, history and audit rows it saves. */
function controllerRecordingSaves() {
  const savedWorkOrders: WorkOrder[] = [];
  const savedHistory: WorkOrderHistory[] = [];
  const auditLogRepo = new InMemoryAuditLogRepository();
  const service = serviceWith({
    workOrderRepo: {
      saveWorkOrder: async (workOrder) => {
        savedWorkOrders.push(workOrder);
        return workOrder;
      },
      saveWorkOrderHistory: async (history) => {
        savedHistory.push(history);
        return history;
      }
    },
    woTypePolicyRepo: { findByTenantAndType: async () => null },
    breakdownReasonRepo: { findById: async () => beltSnapped },
    audit: new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine())
  });
  return { controller: new WorkOrderController(service), savedWorkOrders, savedHistory, savedAuditRows: auditLogRepo.saved };
}

/** Validates a request body with the same options as the global pipe in main.ts. */
function validated(body: object): Promise<CreateWorkOrderRequest> {
  return new ValidationPipe({ transform: true, whitelist: true }).transform(body, { type: 'body', metatype: CreateWorkOrderRequest });
}

describe('WorkOrderController', () => {
  it.each([
    { bodySays: 'another user', body: { ...breakdownRequest, createdBy: 'user-2' } },
    { bodySays: 'nobody', body: breakdownRequest }
  ])('#160 TC1 a raised work order names the signed-in user, whatever the body says: $bodySays', async ({ body }) => {
    const { controller, savedWorkOrders, savedHistory, savedAuditRows } = controllerRecordingSaves();

    await controller.createWorkOrder(await validated(body), 'user-1');

    expect(savedWorkOrders.map((workOrder) => workOrder.createdBy)).toEqual(['user-1']);
    // The engine names the creator in toUserId on the created row, and in fromUserId on the reason row.
    expect(savedHistory).toEqual([
      expect.objectContaining({ eventType: StandardEventType.WorkOrderCreated, toUserId: 'user-1' }),
      expect.objectContaining({ eventType: BREAKDOWN_REASON_RECORDED, fromUserId: 'user-1' })
    ]);
    expect(savedAuditRows).toEqual([
      expect.objectContaining({ action: 'CREATED', userId: 'user-1' }),
      expect.objectContaining({ action: 'BREAKDOWN_REASON_RECORDED', userId: 'user-1' })
    ]);
  });
});
