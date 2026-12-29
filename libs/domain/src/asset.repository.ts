import { Asset, VehicleProfile, MachineProfile, MedicalEquipmentProfile } from './index';

export interface AssetRepository {
  findById(tenantId: string, id: string): Promise<Asset | null>;
  /** In no set order. An id without a current asset of the tenant is left out. */
  findByIds(tenantId: string, ids: string[]): Promise<Asset[]>;
  /** Reads the asset and locks it until the running unit of work ends. Fails outside a unit of work. */
  findByIdForUpdate(tenantId: string, id: string): Promise<Asset | null>;
  findAll(tenantId: string, options?: { categoryId?: string; limit?: number; offset?: number }): Promise<Asset[]>;
  /** Every asset of the tenant that is not deleted, newest first and then by id. Unlike `findAll`, it has no limit. */
  listAllByTenant(tenantId: string): Promise<Asset[]>;
  countByTenant(tenantId: string): Promise<number>;
  sumOwnershipCostByTenant(tenantId: string): Promise<number>;
  save(asset: Asset): Promise<Asset>;
  findByCategory(tenantId: string, categoryId: string): Promise<Asset[]>;
  findBySerialNumber(tenantId: string, serialNumber: string): Promise<Asset | null>;
  softDelete(tenantId: string, id: string): Promise<void>;
}

export interface ExtensionProfileRepository {
  findVehicleProfileByAssetId(tenantId: string, assetId: string): Promise<VehicleProfile | null>;
  findMachineProfileByAssetId(tenantId: string, assetId: string): Promise<MachineProfile | null>;
  /** In no set order, and a deleted asset can still have a profile here: match them by `assetId`. */
  findVehicleProfilesByTenant(tenantId: string): Promise<VehicleProfile[]>;
  /** In no set order, and a deleted asset can still have a profile here: match them by `assetId`. */
  findMachineProfilesByTenant(tenantId: string): Promise<MachineProfile[]>;
  findMedicalEquipmentProfileByAssetId(tenantId: string, assetId: string): Promise<MedicalEquipmentProfile | null>;
  findMedicalEquipmentProfileByRfid(tenantId: string, rfidTag: string): Promise<MedicalEquipmentProfile | null>;
  findMedicalEquipmentProfileByNfc(tenantId: string, nfcTag: string): Promise<MedicalEquipmentProfile | null>;
  saveVehicleProfile(profile: VehicleProfile): Promise<VehicleProfile>;
  saveMachineProfile(profile: MachineProfile): Promise<MachineProfile>;
  saveMedicalEquipmentProfile(profile: MedicalEquipmentProfile): Promise<MedicalEquipmentProfile>;
  softDeleteProfile(tenantId: string, assetId: string): Promise<void>;
}
