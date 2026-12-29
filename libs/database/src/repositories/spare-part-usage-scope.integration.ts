import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { UserRole, WoTaskStatus } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { SparePartUsageEntity } from '../entities/spare-part-usage.entity';
import { WoTaskEntity } from '../entities/task.entity';
import { WorkOrderAssetEntity } from '../entities/work-order.entity';
import { TypeOrmSparePartUsageRepository } from './typeorm-spare-part-usage.repository';

describe('Spare part usage of an asset and of a work order', () => {
  // The ids and tenantId of a task and a usage are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const PUMP_ID = uuidv4();
  const FAN_ID = uuidv4();
  const PUMP_WORK_ORDER_ID = uuidv4();
  const FAN_WORK_ORDER_ID = uuidv4();

  let usageRepo: TypeOrmSparePartUsageRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    usageRepo = new TypeOrmSparePartUsageRepository(AppDataSource.getRepository(SparePartUsageEntity));
  });

  beforeEach(deleteUsageAndTasks);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteUsageAndTasks();
    await AppDataSource.destroy();
  });

  async function deleteUsageAndTasks(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(SparePartUsageEntity).delete({ tenantId });
      await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId });
      await AppDataSource.getRepository(WorkOrderAssetEntity).delete({ tenantId });
    }
  }

  /** Returns the id of a new task: on the pump, for tenant A, unless told otherwise. */
  async function storedTask(overrides: Partial<WoTaskEntity> = {}): Promise<string> {
    const id = uuidv4();
    await AppDataSource.getRepository(WoTaskEntity).insert({
      id,
      tenantId: TENANT_A,
      workOrderId: PUMP_WORK_ORDER_ID,
      assetId: PUMP_ID,
      taskTemplateId: 'replace-seal',
      name: 'Replace the seal',
      status: WoTaskStatus.Completed,
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 30,
      ...overrides,
    });
    return id;
  }

  async function linkToPumpWorkOrder(assetId: string, overrides: Partial<WorkOrderAssetEntity> = {}): Promise<void> {
    await AppDataSource.getRepository(WorkOrderAssetEntity).insert({
      id: uuidv4(),
      tenantId: TENANT_A,
      workOrderId: PUMP_WORK_ORDER_ID,
      assetId,
      ...overrides,
    });
  }

  /** Returns the id of a new usage, for tenant A unless told otherwise. */
  async function storedUsage(
    usage: Pick<SparePartUsageEntity, 'woTaskId' | 'totalCost'> & Partial<SparePartUsageEntity>,
  ): Promise<string> {
    const id = uuidv4();
    await AppDataSource.getRepository(SparePartUsageEntity).insert({
      id,
      tenantId: TENANT_A,
      sparePartId: uuidv4(),
      quantity: 1,
      unitCostAtTimeOfUse: usage.totalCost,
      usedBy: 'mechanic-1',
      usedAt: new Date('2026-12-20T06:00:00Z'),
      ...usage,
    });
    return id;
  }

  function idsOf(usages: { id: string }[]): string[] {
    return usages.map((usage) => usage.id).sort();
  }

  it('#387 TC1 usage of one asset', async () => {
    const sealUsageId = await storedUsage({ woTaskId: await storedTask(), totalCost: 120.5 });
    const gasketUsageId = await storedUsage({ woTaskId: await storedTask({ workOrderId: FAN_WORK_ORDER_ID }), totalCost: 30 });
    await storedUsage({ woTaskId: await storedTask({ assetId: FAN_ID }), totalCost: 700 });

    expect(idsOf(await usageRepo.findByAsset(TENANT_A, PUMP_ID))).toEqual([sealUsageId, gasketUsageId].sort());
    expect(await usageRepo.totalCostByAsset(TENANT_A, PUMP_ID)).toBe(150.5);
  });

  it('#387 TC2 usage of one work order', async () => {
    const sealUsageId = await storedUsage({ woTaskId: await storedTask(), totalCost: 120.5 });
    const usageWithoutAssetId = await storedUsage({ woTaskId: await storedTask({ assetId: undefined }), totalCost: 30 });
    await storedUsage({ woTaskId: await storedTask({ workOrderId: FAN_WORK_ORDER_ID }), totalCost: 700 });

    expect(idsOf(await usageRepo.findByWorkOrder(TENANT_A, PUMP_WORK_ORDER_ID))).toEqual(
      [sealUsageId, usageWithoutAssetId].sort(),
    );
    expect(await usageRepo.totalCostByWorkOrder(TENANT_A, PUMP_WORK_ORDER_ID)).toBe(150.5);
  });

  it('#387 TC3 no usage gives nothing and 0', async () => {
    await storedUsage({ woTaskId: await storedTask(), totalCost: 120.5 });

    expect(await usageRepo.findByAsset(TENANT_A, FAN_ID)).toEqual([]);
    expect(await usageRepo.totalCostByAsset(TENANT_A, FAN_ID)).toBe(0);
    expect(await usageRepo.findByWorkOrder(TENANT_A, FAN_WORK_ORDER_ID)).toEqual([]);
    expect(await usageRepo.totalCostByWorkOrder(TENANT_A, FAN_WORK_ORDER_ID)).toBe(0);
  });

  it("#387 TC4 another tenant's usage is never returned", async () => {
    // Both tenants use the same asset id and work order id, so only the tenant filters keep them apart.
    const taskOfAId = await storedTask();
    const usageOfAId = await storedUsage({ woTaskId: taskOfAId, totalCost: 120.5 });
    const usageOfBId = await storedUsage({
      tenantId: TENANT_B,
      woTaskId: await storedTask({ tenantId: TENANT_B }),
      totalCost: 700,
    });
    // Names a task of the other tenant, so neither tenant may see it.
    await storedUsage({ tenantId: TENANT_B, woTaskId: taskOfAId, totalCost: 5000 });

    for (const { tenantId, usageId, cost } of [
      { tenantId: TENANT_A, usageId: usageOfAId, cost: 120.5 },
      { tenantId: TENANT_B, usageId: usageOfBId, cost: 700 },
    ]) {
      expect(idsOf(await usageRepo.findByAsset(tenantId, PUMP_ID))).toEqual([usageId]);
      expect(await usageRepo.totalCostByAsset(tenantId, PUMP_ID)).toBe(cost);
      expect(idsOf(await usageRepo.findByWorkOrder(tenantId, PUMP_WORK_ORDER_ID))).toEqual([usageId]);
      expect(await usageRepo.totalCostByWorkOrder(tenantId, PUMP_WORK_ORDER_ID)).toBe(cost);
    }
  });

  describe('#387 TC5 a task without an asset uses the only asset of its work order', () => {
    let usageId: string;

    beforeEach(async () => {
      usageId = await storedUsage({ woTaskId: await storedTask({ assetId: undefined }), totalCost: 30 });
      await linkToPumpWorkOrder(PUMP_ID);
    });

    it('counts for the only linked asset', async () => {
      // The same asset linked twice, a link that was removed and a link of another tenant name no second asset.
      await linkToPumpWorkOrder(PUMP_ID);
      await linkToPumpWorkOrder(FAN_ID, { isDeleted: true });
      await linkToPumpWorkOrder(FAN_ID, { tenantId: TENANT_B });

      expect(idsOf(await usageRepo.findByAsset(TENANT_A, PUMP_ID))).toEqual([usageId]);
      expect(await usageRepo.totalCostByAsset(TENANT_A, PUMP_ID)).toBe(30);
      expect(await usageRepo.findByAsset(TENANT_A, FAN_ID)).toEqual([]);
    });

    it('counts for no asset when two are linked', async () => {
      await linkToPumpWorkOrder(FAN_ID);

      for (const assetId of [PUMP_ID, FAN_ID]) {
        expect(await usageRepo.findByAsset(TENANT_A, assetId)).toEqual([]);
        expect(await usageRepo.totalCostByAsset(TENANT_A, assetId)).toBe(0);
      }
      expect(idsOf(await usageRepo.findByWorkOrder(TENANT_A, PUMP_WORK_ORDER_ID))).toEqual([usageId]);
      expect(await usageRepo.totalCostByWorkOrder(TENANT_A, PUMP_WORK_ORDER_ID)).toBe(30);
    });

    it("the asset of the task goes before the work order's", async () => {
      const fanUsageId = await storedUsage({ woTaskId: await storedTask({ assetId: FAN_ID }), totalCost: 700 });

      expect(idsOf(await usageRepo.findByAsset(TENANT_A, FAN_ID))).toEqual([fanUsageId]);
      expect(idsOf(await usageRepo.findByAsset(TENANT_A, PUMP_ID))).toEqual([usageId]);
    });
  });

  it('#387 usage of a deleted task and deleted usage are left out', async () => {
    const sealUsageId = await storedUsage({ woTaskId: await storedTask(), totalCost: 120.5 });
    // Only the flag is set, because some repositories delete without a time.
    await storedUsage({ woTaskId: await storedTask({ isDeleted: true }), totalCost: 700 });
    await storedUsage({ woTaskId: await storedTask(), totalCost: 5000, isDeleted: true });

    expect(idsOf(await usageRepo.findByAsset(TENANT_A, PUMP_ID))).toEqual([sealUsageId]);
    expect(await usageRepo.totalCostByAsset(TENANT_A, PUMP_ID)).toBe(120.5);
    expect(idsOf(await usageRepo.findByWorkOrder(TENANT_A, PUMP_WORK_ORDER_ID))).toEqual([sealUsageId]);
    expect(await usageRepo.totalCostByWorkOrder(TENANT_A, PUMP_WORK_ORDER_ID)).toBe(120.5);
  });
});
