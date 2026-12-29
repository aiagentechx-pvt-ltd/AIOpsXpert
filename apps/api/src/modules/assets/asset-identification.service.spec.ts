import { describe, expect, it } from 'vitest';
import {
  Asset,
  AssetRepository,
  AssetScanEvent,
  ExtensionProfileRepository,
  TenantContext,
  WorkOrder,
  WorkOrderPriority,
  WorkOrderRepository,
  WorkOrderStatus,
} from '@aiopsxpert/domain';
import { AssetIdentificationService } from './asset-identification.service';

const TENANT = 'tenant-a';
const FIND_ALL_DEFAULT_LIMIT = 20;

// T comes from the parameter the test double is passed to, or is written out.
function stub<T>(implemented: Partial<NoInfer<T>>): T {
  return implemented as T;
}

const assetWithTag = (nfcTag: string) => stub<Asset>({ id: `asset-of-${nfcTag}`, name: `Asset of ${nfcTag}`, nfcTag });

const nfcScan = (code: string): AssetScanEvent => ({
  code,
  modality: 'nfc',
  scannedBy: 'user-1',
  scannedAt: new Date('2026-12-29T06:00:00Z'),
});

/**
 * A service whose tenant has these assets, newest first, and these work orders by asset id, newest first.
 * `findAll` and `listWorkOrders` answer as the real ones do, so a service that uses them fails these tests.
 */
function serviceWith(assets: Asset[], workOrdersByAsset = new Map<string, WorkOrder[]>()) {
  const ofTenant = <T>(tenantId: string, rows: T[]) => (tenantId === TENANT ? rows : []);
  const assetRepo = stub<AssetRepository>({
    findAll: async (tenantId) => ofTenant(tenantId, assets).slice(0, FIND_ALL_DEFAULT_LIMIT),
    listAllByTenant: async (tenantId) => ofTenant(tenantId, assets),
    findById: async (tenantId, id) => ofTenant(tenantId, assets).find((asset) => asset.id === id) ?? null,
    findBySerialNumber: async () => null,
  });
  const profileRepo = stub<ExtensionProfileRepository>({ findMedicalEquipmentProfileByNfc: async () => null });
  const workOrderRepo = stub<WorkOrderRepository>({
    listWorkOrders: async (tenantId) => ofTenant(tenantId, [...workOrdersByAsset.values()].flat()),
    findByAsset: async (tenantId, assetId) => ofTenant(tenantId, workOrdersByAsset.get(assetId) ?? []),
  });
  return new AssetIdentificationService(assetRepo, profileRepo, workOrderRepo, new TenantContext(TENANT));
}

describe('AssetIdentificationService', () => {
  it('#361 TC1 an NFC tag finds its asset among many', async () => {
    const assets = Array.from({ length: 25 }, (_, index) => assetWithTag(`tag-${index + 1}`));

    const { asset, resolution } = await serviceWith(assets).resolveScan(nfcScan('tag-25'));

    expect(asset.id).toBe('asset-of-tag-25');
    expect(resolution.resolvedVia).toBe('nfc');
  });

  it('#361 TC2 only the open work orders of the scanned asset are listed', async () => {
    const workOrder = (id: string, status: WorkOrderStatus) =>
      stub<WorkOrder>({ id, status, title: `Work order ${id}`, priority: WorkOrderPriority.High });
    const openWorkOrders = Array.from({ length: 11 }, (_, index) => workOrder(`pump-${index + 1}`, WorkOrderStatus.InProgress));
    const finishedWorkOrders = [
      workOrder('pump-completed', WorkOrderStatus.Completed),
      workOrder('pump-approved', WorkOrderStatus.Approved),
      workOrder('pump-cancelled', WorkOrderStatus.Cancelled),
    ];
    const workOrdersByAsset = new Map([
      ['asset-of-fan', [workOrder('fan-1', WorkOrderStatus.InProgress)]],
      ['asset-of-pump', [...finishedWorkOrders, ...openWorkOrders]],
    ]);
    const service = serviceWith([assetWithTag('fan'), assetWithTag('pump')], workOrdersByAsset);

    const { activeWorkOrders } = await service.resolveScan(nfcScan('pump'));

    expect(activeWorkOrders.map(({ id }) => id)).toEqual(openWorkOrders.slice(0, 10).map(({ id }) => id));
    expect(activeWorkOrders[0]).toEqual({
      id: 'pump-1',
      title: 'Work order pump-1',
      status: WorkOrderStatus.InProgress,
      priority: WorkOrderPriority.High,
    });
  });
});
