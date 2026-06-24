import { BaseApiClient } from './base.client';

export class ProcurementClient extends BaseApiClient {
  public static readonly BASE_PATH = 'masters/procurement';
  public static readonly ROUTES = {
    VENDORS: 'vendors',
    VENDOR_BY_ID: 'vendors/:id',
    VENDOR_CONTRACTS: 'vendors/:vendorId/contracts',
    VENDOR_PERFORMANCE: 'vendors/:vendorId/performance',
    CONTRACTS: 'contracts',
    CONTRACT_BY_ID: 'contracts/:id',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listVendors(): Promise<any[]> {
    return this.get<any[]>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.VENDORS}`);
  }

  async getVendor(id: string): Promise<any> {
    return this.get<any>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.VENDOR_BY_ID.replace(':id', id)}`);
  }

  async createVendor(data: any): Promise<any> {
    return this.post<any>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.VENDORS}`, data);
  }

  async listContractsByVendor(vendorId: string): Promise<any[]> {
    return this.get<any[]>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.VENDOR_CONTRACTS.replace(':vendorId', vendorId)}`);
  }

  async getVendorPerformance(vendorId: string): Promise<any> {
    return this.get<any>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.VENDOR_PERFORMANCE.replace(':vendorId', vendorId)}`);
  }

  async listContracts(): Promise<any[]> {
    return this.get<any[]>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.CONTRACTS}`);
  }

  async getContract(id: string): Promise<any> {
    return this.get<any>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.CONTRACT_BY_ID.replace(':id', id)}`);
  }

  async createContract(data: any): Promise<any> {
    return this.post<any>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.CONTRACTS}`, data);
  }

  async updateContract(id: string, data: any): Promise<any> {
    return this.put<any>(`/${ProcurementClient.BASE_PATH}/${ProcurementClient.ROUTES.CONTRACT_BY_ID.replace(':id', id)}`, data);
  }
}
