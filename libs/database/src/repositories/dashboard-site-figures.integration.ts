import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WorkOrderPriority, WorkOrderStatus, WorkOrderType, type AssetRiskScore, type WorkOrder } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { AssetRiskScoreEntity } from '../entities/asset-risk-score.entity';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';
import { WorkOrderAssetEntity, WorkOrderEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';
import { TypeOrmAssetRiskRepository } from './typeorm-iot.repository';
import { TypeOrmWorkOrderRepository } from './work-order.repository';

describe('#497 the figures of one site', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants use the same ids, so only the tenant filter can keep B's rows out.
  const PUNE = uuidv4();
  const DELHI = uuidv4();
  const PRESS = uuidv4();
  const CRANE = uuidv4();

  let workOrderRepo: TypeOrmWorkOrderRepository;
  let riskRepo: TypeOrmAssetRiskRepository;

  function workOrder(tenantId: string, siteId: string, overrides: Partial<WorkOrder> = {}): WorkOrder {
    return {
      id: uuidv4(),
      tenantId,
      siteId,
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.Medium,
      status: WorkOrderStatus.Created,
      title: 'Loom 4 stopped',
      createdBy: 'user-1',
      createdAt: new Date(),
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1,
      ...overrides,
    };
  }

  function highRisk(tenantId: string, assetId: string): AssetRiskScore {
    return {
      id: uuidv4(),
      tenantId,
      assetId,
      score: 90,
      criticality: 'high',
      factors: {},
      calculatedAt: new Date(),
      probabilityOfFailure: 0.9,
      estimatedTimeUntilFailureHours: 48,
      criticalityScore: 50,
      totalRiskScore: 45,
      updatedAt: new Date(),
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) await AppDataSource.initialize();
    workOrderRepo = new TypeOrmWorkOrderRepository(
      AppDataSource.getRepository(WorkOrderEntity),
      AppDataSource.getRepository(WorkOrderAssetEntity),
      AppDataSource.getRepository(WorkOrderHistoryEntity),
      AppDataSource.getRepository(InspectionEntity),
      AppDataSource.getRepository(InspectionItemEntity),
    );
    riskRepo = new TypeOrmAssetRiskRepository(AppDataSource.getRepository(AssetRiskScoreEntity));

    const workOrders = [
      workOrder(TENANT_A, PUNE, { priority: WorkOrderPriority.Low }),
      workOrder(TENANT_A, PUNE, { status: WorkOrderStatus.Completed }),
      workOrder(TENANT_A, DELHI),
      workOrder(TENANT_A, DELHI),
      workOrder(TENANT_B, PUNE),
    ];
    for (const row of workOrders) await workOrderRepo.saveWorkOrder(row);
    for (const [tenantId, assetId] of [
      [TENANT_A, PRESS],
      [TENANT_A, CRANE],
      [TENANT_B, PRESS],
    ]) {
      await riskRepo.upsert(highRisk(tenantId, assetId));
    }
  });

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId });
      await AppDataSource.getRepository(AssetRiskScoreEntity).delete({ tenantId });
    }
    await AppDataSource.destroy();
  });

  it('#497 TC1 active work orders are counted by site and tenant', async () => {
    expect(await workOrderRepo.countActiveWorkOrders(TENANT_A, PUNE)).toBe(1);
    expect(await workOrderRepo.countActiveWorkOrders(TENANT_A)).toBe(3);
  });

  it('#497 TC1 the limit of the list applies to the site, not to the tenant', async () => {
    // Without a site, the work orders of Delhi come first and fill the limit.
    const firstOfTenant = await workOrderRepo.listActiveWorkOrdersForDashboard(TENANT_A, 2);
    const firstOfPune = await workOrderRepo.listActiveWorkOrdersForDashboard(TENANT_A, 2, PUNE);

    expect(firstOfTenant.map((row) => row.siteId)).toEqual([DELHI, DELHI]);
    expect(firstOfPune.map((row) => [row.tenantId, row.siteId])).toEqual([[TENANT_A, PUNE]]);
  });

  it('#497 TC1 high risks are counted by asset and tenant', async () => {
    expect(await riskRepo.countHighRisk(TENANT_A, [PRESS])).toBe(1);
    expect(await riskRepo.countHighRisk(TENANT_A, [])).toBe(0);
    expect(await riskRepo.countHighRisk(TENANT_A)).toBe(2);
  });
});
