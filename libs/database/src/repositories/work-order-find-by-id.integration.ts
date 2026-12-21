import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { WorkOrder, WorkOrderPriority, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmWorkOrderRepository } from './work-order.repository';
import { WorkOrderEntity, WorkOrderAssetEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';

describe('Work order lookup by id (#135)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let workOrderRepo: TypeOrmWorkOrderRepository;
  let workOrderForA: WorkOrder;
  let workOrderForB: WorkOrder;

  function breakdownFor(tenantId: string): WorkOrder {
    return {
      id: uuidv4(),
      tenantId,
      siteId: 'site-1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      status: WorkOrderStatus.Created,
      title: 'Loom 4 stopped',
      createdBy: 'user-1',
      createdAt: new Date(),
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    workOrderRepo = new TypeOrmWorkOrderRepository(
      AppDataSource.getRepository(WorkOrderEntity),
      AppDataSource.getRepository(WorkOrderAssetEntity),
      AppDataSource.getRepository(WorkOrderHistoryEntity),
      AppDataSource.getRepository(InspectionEntity),
      AppDataSource.getRepository(InspectionItemEntity),
    );
    workOrderForA = await workOrderRepo.saveWorkOrder(breakdownFor(TENANT_A));
    workOrderForB = await workOrderRepo.saveWorkOrder(breakdownFor(TENANT_B));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId });
    }
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it('#135 TC1 a saved work order is found by its tenant and id', async () => {
    const found = await workOrderRepo.findById(TENANT_A, workOrderForA.id);

    expect(found?.id).toBe(workOrderForA.id);
    expect(found?.tenantId).toBe(TENANT_A);
    expect(found?.title).toBe('Loom 4 stopped');
  });

  it("#135 TC2 another tenant's work order id finds nothing", async () => {
    expect(await workOrderRepo.findById(TENANT_B, workOrderForA.id)).toBeNull();
    expect(await workOrderRepo.findById(TENANT_A, workOrderForB.id)).toBeNull();
  });
});
