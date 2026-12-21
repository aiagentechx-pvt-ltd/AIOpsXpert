import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { BreakdownReason, WorkOrder, WorkOrderPriority, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmBreakdownReasonRepository } from './typeorm-breakdown-reason.repository';
import { TypeOrmWorkOrderRepository } from './work-order.repository';
import { BreakdownReasonEntity } from '../entities/breakdown-reason.entity';
import { WorkOrderEntity, WorkOrderAssetEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';

describe('Tenant Isolation Integration (Breakdown reasons)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let reasonRepo: TypeOrmBreakdownReasonRepository;
  let workOrderRepo: TypeOrmWorkOrderRepository;
  let beltSnappedForA: BreakdownReason;
  let motorFailureForA: BreakdownReason;
  let retiredReasonForA: BreakdownReason;
  let motorFailureForB: BreakdownReason;

  function reasonFor(tenantId: string, name: string): BreakdownReason {
    return { id: uuidv4(), tenantId, name, isActive: true, version: 1 };
  }

  function breakdownWorkOrder(tenantId: string, breakdownReasonId?: string): WorkOrder {
    return {
      id: uuidv4(),
      tenantId,
      siteId: 'site-1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      status: WorkOrderStatus.Created,
      title: 'Conveyor stopped',
      createdBy: 'user-1',
      createdAt: new Date(),
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1,
      breakdownReasonId,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    reasonRepo = new TypeOrmBreakdownReasonRepository(AppDataSource.getRepository(BreakdownReasonEntity));
    workOrderRepo = new TypeOrmWorkOrderRepository(
      AppDataSource.getRepository(WorkOrderEntity),
      AppDataSource.getRepository(WorkOrderAssetEntity),
      AppDataSource.getRepository(WorkOrderHistoryEntity),
      AppDataSource.getRepository(InspectionEntity),
      AppDataSource.getRepository(InspectionItemEntity),
    );

    // Saved out of name order, so the ordering check means something.
    motorFailureForA = await reasonRepo.save(reasonFor(TENANT_A, 'Motor failure'));
    beltSnappedForA = await reasonRepo.save(reasonFor(TENANT_A, 'Belt snapped'));
    retiredReasonForA = await reasonRepo.save({ ...reasonFor(TENANT_A, 'Old sensor fault'), isActive: false });
    motorFailureForB = await reasonRepo.save(reasonFor(TENANT_B, 'Motor failure'));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId });
      await AppDataSource.getRepository(BreakdownReasonEntity).delete({ tenantId });
    }
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#80 TC1 tenant A never sees tenant B's breakdown reasons", async () => {
    const reasonsForA = await reasonRepo.listByTenant(TENANT_A);
    const reasonsForB = await reasonRepo.listByTenant(TENANT_B);

    expect(reasonsForA.map((reason) => reason.name)).toEqual(['Belt snapped', 'Motor failure', 'Old sensor fault']);
    expect(reasonsForB.map((reason) => reason.id)).toEqual([motorFailureForB.id]);
  });

  it('#80 TC2 only active reasons are offered for picking', async () => {
    const pickableForA = await reasonRepo.listActiveByTenant(TENANT_A);

    expect(pickableForA.map((reason) => reason.id)).toEqual([beltSnappedForA.id, motorFailureForA.id]);
    expect(pickableForA.map((reason) => reason.id)).not.toContain(retiredReasonForA.id);
  });

  it("#80 TC3 another tenant's reason id finds nothing", async () => {
    expect(await reasonRepo.findById(TENANT_A, motorFailureForB.id)).toBeNull();
    expect(await reasonRepo.findById(TENANT_B, motorFailureForA.id)).toBeNull();
    expect(await reasonRepo.findByIds(TENANT_A, [motorFailureForB.id])).toEqual([]);

    const foundForA = await reasonRepo.findByIds(TENANT_A, [motorFailureForA.id, motorFailureForB.id]);
    expect(foundForA.map((reason) => reason.id)).toEqual([motorFailureForA.id]);

    // Writing with tenant B's id, as a new reason or as a revision, never touches B's row.
    await expect(reasonRepo.save({ ...motorFailureForB, tenantId: TENANT_A, name: 'Taken over' })).rejects.toThrow();
    await expect(
      reasonRepo.save({ ...motorFailureForB, tenantId: TENANT_A, name: 'Taken over', version: 2 }),
    ).rejects.toThrow(/not saved/);
    expect((await reasonRepo.findById(TENANT_B, motorFailureForB.id))?.name).toBe('Motor failure');
  });

  it('#80 TC4 reason names are unique per tenant ignoring case', async () => {
    await expect(reasonRepo.save(reasonFor(TENANT_A, 'motor failure'))).rejects.toThrow(/UQ_breakdown_reason_tenant_name/);
    // Tenant B already holds "Motor failure" (saved in setup) alongside tenant A's.
    expect((await reasonRepo.findById(TENANT_B, motorFailureForB.id))?.name).toBe('Motor failure');
  });

  it('#80 a stale revision never overwrites a newer one', async () => {
    const original = await reasonRepo.save(reasonFor(TENANT_A, 'Bearing seized'));
    await reasonRepo.save({ ...original, name: 'Bearing seized (main drive)', version: 2 });

    // A second editor who also started from version 1 must not overwrite the first edit.
    await expect(reasonRepo.save({ ...original, name: 'Bearing worn', version: 2 })).rejects.toThrow(/not saved/);
    expect((await reasonRepo.findById(TENANT_A, original.id))?.name).toBe('Bearing seized (main drive)');
  });

  it('#80 TC5 a work order keeps the reason picked for it', async () => {
    const withReason = await workOrderRepo.saveWorkOrder(breakdownWorkOrder(TENANT_A, beltSnappedForA.id));
    const withoutReason = await workOrderRepo.saveWorkOrder(breakdownWorkOrder(TENANT_A));

    // Read back through listWorkOrders, which uses the same mapper as findById: findById currently
    // asks for an `assets` relation the entity does not have, so it throws on any work order (#135).
    const workOrdersForA = await workOrderRepo.listWorkOrders(TENANT_A);
    const readBack = (id: string) => workOrdersForA.find((workOrder) => workOrder.id === id);

    expect(readBack(withReason.id)?.breakdownReasonId).toBe(beltSnappedForA.id);
    expect(readBack(withoutReason.id)?.breakdownReasonId).toBeUndefined();
  });
});
