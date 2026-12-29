import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Asset,
  AssetHealthRepository,
  AssetHealthScore,
  TenantContext,
  WorkOrder,
  WorkOrderRepository,
  WorkOrderStatus,
} from '@aiopsxpert/domain';
import { AssetHealthCalculator } from './asset-health.calculator';
import { AssetHealthService } from './asset-health.service';

const NOW = '2026-12-29T06:00:00Z';

describe('AssetHealthService', () => {
  // A test double has only what the path under test uses; T comes from the parameter it is passed to, or is written out.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  const completedOn = (day: string) =>
    stub<WorkOrder>({
      tenantId: 'tenant-a',
      status: WorkOrderStatus.Completed,
      createdAt: new Date(`${day}T06:00:00Z`),
      completedAt: new Date(`${day}T10:00:00Z`),
    });

  const workOrdersByAsset = new Map([
    ['asset-without-work-orders', []],
    ['asset-that-fails-often', [completedOn('2026-12-01'), completedOn('2026-12-10'), completedOn('2026-12-20')]],
  ]);

  const findsNothing = async () => [];

  function serviceWithBothAssets() {
    const workOrders: Partial<WorkOrderRepository> = {
      listWorkOrders: async () => [...workOrdersByAsset.values()].flat(),
      findByAsset: async (_tenantId, assetId) => workOrdersByAsset.get(assetId) ?? [],
    };
    const healthScores: Partial<AssetHealthRepository> = { findLatest: async () => null, save: async (score) => score };
    const calculator = new AssetHealthCalculator(
      stub(healthScores),
      stub({ findByAssetId: findsNothing }) /* pmScheduleRepo */,
      stub({ findInDateRange: findsNothing }) /* pmLogRepo */,
      stub({ findByAssetId: findsNothing }) /* downtimeRepo */,
      stub({ findByAssetId: findsNothing }) /* calibrationRecordRepo */,
      stub({ findByAssetId: findsNothing }) /* calibrationScheduleRepo */,
      stub({ findByAsset: findsNothing }) /* spareUsageRepo */,
      stub(workOrders),
    );
    return new AssetHealthService(
      stub(healthScores),
      stub({ findById: async (_tenantId: string, id: string) => stub<Asset>({ id }) }),
      stub({ findByAssetId: findsNothing }) /* downtimeRepo */,
      stub({ findByAsset: findsNothing }) /* spareUsageRepo */,
      stub(workOrders),
      calculator,
      new TenantContext('tenant-a'),
    );
  }

  const repeatedFailures = (score: AssetHealthScore) =>
    score.components.find((component) => component.name === 'failure_recurrence')?.rawValue;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("#355 TC1 another asset's work orders do not change the health score", async () => {
    const service = serviceWithBothAssets();

    expect(repeatedFailures(await service.getHealthScore('asset-without-work-orders'))).toBe(0);
    expect(repeatedFailures(await service.getHealthScore('asset-that-fails-often'))).toBe(2);
  });

  it("#355 TC2 another asset's work orders do not change the reliability figures", async () => {
    const service = serviceWithBothAssets();

    expect(await service.getReliabilityKpis('asset-without-work-orders')).toMatchObject({ mttr: null, failureRecurrenceRate: 0 });
    expect(await service.getReliabilityKpis('asset-that-fails-often')).toMatchObject({ mttr: 4, failureRecurrenceRate: 1 });
  });
});
