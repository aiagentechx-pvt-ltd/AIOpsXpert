import type { ProcurementRepository, ServiceContract, Vendor } from '@aiopsxpert/domain';

export const TENANT_A = 'tenant-a';
export const VENDOR_A = { id: '4be0643f-1d98-473b-97cd-ca98a65347dd', tenantId: TENANT_A } as Vendor;
export const VENDOR_OF_TENANT_B = { id: '9a1c7f52-3f0e-4c57-8a53-0f6a5f0f7b21', tenantId: 'tenant-b' } as Vendor;

/** Holds vendors and contracts in memory. */
export class InMemoryProcurementRepository implements Partial<ProcurementRepository> {
  contracts: ServiceContract[] = [];

  async findVendorById(tenantId: string, id: string): Promise<Vendor | null> {
    const vendors = [VENDOR_A, VENDOR_OF_TENANT_B];
    return vendors.find((vendor) => vendor.tenantId === tenantId && vendor.id === id.toLowerCase()) ?? null;
  }

  async findContractById(tenantId: string, id: string): Promise<ServiceContract | null> {
    return this.contracts.find((contract) => contract.tenantId === tenantId && contract.id === id) ?? null;
  }

  async saveContract(saved: ServiceContract): Promise<ServiceContract> {
    this.contracts = [...this.contracts.filter((contract) => contract.id !== saved.id), saved];
    return saved;
  }
}
