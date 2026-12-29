import { Asset, VehicleProfile, MachineProfile, MedicalEquipmentProfile } from './index';

export interface AssetRepository {
  findById(tenantId: string, id: string): Promise<Asset | null>;
  /** Reads the asset and locks it until the running unit of work ends. Fails outside a unit of work. */
  findByIdForUpdate(tenantId: string, id: string): Promise<Asset | null>;
  findAll(tenantId: string, options?: { categoryId?: string; limit?: number; offset?: number }): Promise<Asset[]>;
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
  findMedicalEquipmentProfileByAssetId(tenantId: string, assetId: string): Promise<MedicalEquipmentProfile | null>;
  findMedicalEquipmentProfileByRfid(tenantId: string, rfidTag: string): Promise<MedicalEquipmentProfile | null>;
  findMedicalEquipmentProfileByNfc(tenantId: string, nfcTag: string): Promise<MedicalEquipmentProfile | null>;
  saveVehicleProfile(profile: VehicleProfile): Promise<VehicleProfile>;
  saveMachineProfile(profile: MachineProfile): Promise<MachineProfile>;
  saveMedicalEquipmentProfile(profile: MedicalEquipmentProfile): Promise<MedicalEquipmentProfile>;
  softDeleteProfile(tenantId: string, assetId: string): Promise<void>;
}
