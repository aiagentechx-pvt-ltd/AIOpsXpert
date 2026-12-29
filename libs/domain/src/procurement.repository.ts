import { Vendor, ServiceContract } from './index';

export interface ProcurementRepository {
  findAllVendors(tenantId: string): Promise<Vendor[]>;
  findVendorById(tenantId: string, id: string): Promise<Vendor | null>;
  saveVendor(vendor: Vendor): Promise<Vendor>;
  
  findAllContracts(tenantId: string): Promise<ServiceContract[]>;
  findContractById(tenantId: string, id: string): Promise<ServiceContract | null>;
  /** In no set order. An id without a current contract of the tenant is left out. */
  findContractsByIds(tenantId: string, ids: string[]): Promise<ServiceContract[]>;
  findContractsByVendor(tenantId: string, vendorId: string): Promise<ServiceContract[]>;
  findContractsByAsset(tenantId: string, assetId: string): Promise<ServiceContract[]>;
  saveContract(contract: ServiceContract): Promise<ServiceContract>;
}
