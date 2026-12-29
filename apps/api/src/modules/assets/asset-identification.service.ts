import { Inject, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  ASSET_REPOSITORY,
  AssetRepository,
  PROFILE_REPOSITORY,
  ExtensionProfileRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrderStatus,
  TenantContext,
  EntityNotFoundError,
  AssetScanEvent,
  AssetScanResolution,
} from '@aiopsxpert/domain';

const INACTIVE_STATUSES = [WorkOrderStatus.Completed, WorkOrderStatus.Approved, WorkOrderStatus.Cancelled];
const MAX_LISTED_WORK_ORDERS = 10;

@Injectable()
export class AssetIdentificationService {
  constructor(
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(PROFILE_REPOSITORY)
    private readonly profileRepo: ExtensionProfileRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  /**
   * Resolves a scan event to an Asset using a priority-ordered lookup chain:
   *   1. Asset.qrCode (base asset field)
   *   2. MedicalEquipmentProfile.rfidTag
   *   3. Asset.nfcTag (base asset field) or MedicalEquipmentProfile.nfcTag
   *   4. Asset.serialNumber (catch-all for barcode)
   *   5. Asset.id (direct lookup), only for a code with the form of a uuid
   *
   * Returns the asset + its newest active work orders so the mobile scan resolution
   * screen can display actionable context in one round-trip.
   */
  async resolveScan(event: AssetScanEvent): Promise<{
    resolution: AssetScanResolution;
    asset: { id: string; name: string; serialNumber?: string; siteId?: string };
    activeWorkOrders: { id: string; title: string; status: string; priority: string }[];
  }> {
    const { tenantId } = this;
    const { code, modality, scannedBy, scannedAt } = event;
    // Most assets have no QR code or tag, so an empty code must not match one of them.
    if (!code) throw new EntityNotFoundError('Asset');

    let assetId: string | null = null;
    let resolvedVia: AssetScanResolution['resolvedVia'] = modality;

    // 1. Try base asset qrCode field (all modalities can carry a QR value)
    const allAssets = await this.assetRepo.listAllByTenant(tenantId);
    const byQr = allAssets.find((asset) => asset.qrCode === code);
    if (byQr) {
      assetId = byQr.id;
      resolvedVia = 'qr';
    }

    // 2. RFID tag on MedicalEquipmentProfile
    if (!assetId && modality === 'rfid') {
      const profile = await this.profileRepo.findMedicalEquipmentProfileByRfid(tenantId, code);
      if (profile) {
        assetId = profile.assetId;
        resolvedVia = 'rfid';
      }
    }

    // 3. NFC tag on base asset or MedicalEquipmentProfile
    if (!assetId && modality === 'nfc') {
      const byNfc = allAssets.find((asset) => asset.nfcTag === code);
      if (byNfc) {
        assetId = byNfc.id;
        resolvedVia = 'nfc';
      } else {
        const profile = await this.profileRepo.findMedicalEquipmentProfileByNfc(tenantId, code);
        if (profile) {
          assetId = profile.assetId;
          resolvedVia = 'nfc';
        }
      }
    }

    // 4. Serial number (barcode / generic QR fallback)
    if (!assetId) {
      const bySn = await this.assetRepo.findBySerialNumber(tenantId, code);
      if (bySn) {
        assetId = bySn.id;
        resolvedVia = 'serialNumber';
      }
    }

    // 5. Direct asset ID. The database refuses what is not a uuid. 'loose' does not check the
    // version digit, because the ids of the demo data have no valid one.
    if (!assetId && isUUID(code, 'loose')) {
      const byId = await this.assetRepo.findById(tenantId, code);
      if (byId) {
        assetId = byId.id;
        resolvedVia = 'id';
      }
    }

    if (!assetId) {
      throw new EntityNotFoundError('Asset', `scan:${code}`);
    }

    const asset = await this.assetRepo.findById(tenantId, assetId);
    if (!asset) throw new EntityNotFoundError('Asset', assetId);

    const workOrders = await this.woRepo.findByAsset(tenantId, assetId);
    const activeWorkOrders = workOrders
      .filter((wo) => !INACTIVE_STATUSES.includes(wo.status))
      .slice(0, MAX_LISTED_WORK_ORDERS)
      .map((wo) => ({
        id: wo.id,
        title: wo.title ?? '',
        status: wo.status,
        priority: wo.priority,
      }));

    const resolution: AssetScanResolution = {
      assetId,
      tenantId,
      resolvedVia,
      scannedAt,
      scannedBy,
    };

    return {
      resolution,
      asset: {
        id: asset.id,
        name: asset.name,
        serialNumber: asset.serialNumber,
        siteId: asset.siteId,
      },
      activeWorkOrders,
    };
  }
}
