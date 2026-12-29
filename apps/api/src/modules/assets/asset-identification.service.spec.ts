import { isUUID } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  Asset,
  AssetRepository,
  AssetScanEvent,
  AssetScanModality,
  EntityNotFoundError,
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

// The form of the ids in the demo data: the database accepts them, although they name no uuid version.
const assetId = (assetNumber: number) => `11100001-0000-0000-0000-${String(assetNumber).padStart(12, '0')}`;

const assetWithTag = (nfcTag: string, assetNumber: number) =>
  stub<Asset>({ id: assetId(assetNumber), name: `Asset of ${nfcTag}`, nfcTag });

const MODALITIES: AssetScanModality[] = ['qr', 'barcode', 'nfc', 'rfid'];

const scan = (modality: AssetScanModality, code: string): AssetScanEvent => ({
  code,
  modality,
  scannedBy: 'user-1',
  scannedAt: new Date('2026-12-29T06:00:00Z'),
});

/**
 * A service whose tenant has these assets, newest first, and these work orders by asset id, newest first.
 * `findById` refuses what is not a uuid, as the database does.
 * `findAll` and `listWorkOrders` answer as the real ones do, so a service that uses them fails these tests.
 */
function serviceWith(assets: Asset[], workOrdersByAsset = new Map<string, WorkOrder[]>()) {
  const ofTenant = <T>(tenantId: string, rows: T[]) => (tenantId === TENANT ? rows : []);
  const assetRepo = stub<AssetRepository>({
    findAll: async (tenantId) => ofTenant(tenantId, assets).slice(0, FIND_ALL_DEFAULT_LIMIT),
    listAllByTenant: async (tenantId) => ofTenant(tenantId, assets),
    findById: async (tenantId, id) => {
      if (!isUUID(id, 'loose')) throw new Error(`invalid input syntax for type uuid: "${id}"`);
      return ofTenant(tenantId, assets).find((asset) => asset.id === id) ?? null;
    },
    findBySerialNumber: async (tenantId, serialNumber) =>
      ofTenant(tenantId, assets).find((asset) => asset.serialNumber === serialNumber) ?? null,
  });
  const profileRepo = stub<ExtensionProfileRepository>({
    findMedicalEquipmentProfileByNfc: async () => null,
    findMedicalEquipmentProfileByRfid: async () => null,
  });
  const workOrderRepo = stub<WorkOrderRepository>({
    listWorkOrders: async (tenantId) => ofTenant(tenantId, [...workOrdersByAsset.values()].flat()),
    findByAsset: async (tenantId, assetId) => ofTenant(tenantId, workOrdersByAsset.get(assetId) ?? []),
  });
  return new AssetIdentificationService(assetRepo, profileRepo, workOrderRepo, new TenantContext(TENANT));
}

describe('AssetIdentificationService', () => {
  it('#361 TC1 an NFC tag finds its asset among many', async () => {
    const assets = Array.from({ length: 25 }, (_, index) => assetWithTag(`tag-${index + 1}`, index + 1));

    const { asset, resolution } = await serviceWith(assets).resolveScan(scan('nfc', 'tag-25'));

    expect(asset.id).toBe(assetId(25));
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
      [assetId(1), [workOrder('fan-1', WorkOrderStatus.InProgress)]],
      [assetId(2), [...finishedWorkOrders, ...openWorkOrders]],
    ]);
    const service = serviceWith([assetWithTag('fan', 1), assetWithTag('pump', 2)], workOrdersByAsset);

    const { activeWorkOrders } = await service.resolveScan(scan('nfc', 'pump'));

    expect(activeWorkOrders.map(({ id }) => id)).toEqual(openWorkOrders.slice(0, 10).map(({ id }) => id));
    expect(activeWorkOrders[0]).toEqual({
      id: 'pump-1',
      title: 'Work order pump-1',
      status: WorkOrderStatus.InProgress,
      priority: WorkOrderPriority.High,
    });
  });

  it.each(MODALITIES)('#475 TC1 a QR code finds its asset whatever the serial number is: %s', async (modality) => {
    const fan = stub<Asset>({ id: assetId(1), name: 'Fan', serialNumber: 'QR-PUMP' });
    const pump = stub<Asset>({ id: assetId(2), name: 'Pump', serialNumber: 'SN-2', qrCode: 'QR-PUMP' });

    const { asset, resolution } = await serviceWith([fan, pump]).resolveScan(scan(modality, 'QR-PUMP'));

    expect(asset.name).toBe('Pump');
    expect(resolution.resolvedVia).toBe('qr');
  });

  it.each(MODALITIES)('#475 TC2 an unknown code is not looked up as an id: %s', async (modality) => {
    const service = serviceWith([assetWithTag('fan', 1)]);

    await expect(service.resolveScan(scan(modality, 'no-such-code'))).rejects.toThrow(EntityNotFoundError);
  });

  it('#475 an id that belongs to no asset is an unknown code', async () => {
    const service = serviceWith([assetWithTag('fan', 1)]);

    await expect(service.resolveScan(scan('qr', assetId(2)))).rejects.toThrow(EntityNotFoundError);
  });

  it('#475 a scan without a code does not find an asset that has no QR code', async () => {
    const service = serviceWith([stub<Asset>({ id: assetId(1), name: 'Fan', qrCode: '' })]);

    await expect(service.resolveScan(scan('qr', ''))).rejects.toThrow(EntityNotFoundError);
  });

  it.each([assetId(1), 'bd3f749a-347f-472f-afb8-430e434531f9'])('#475 TC3 the id of an asset finds it: %s', async (id) => {
    const { asset, resolution } = await serviceWith([stub<Asset>({ id, name: 'Fan' })]).resolveScan(scan('qr', id));

    expect(asset.name).toBe('Fan');
    expect(resolution.resolvedVia).toBe('id');
  });
});
