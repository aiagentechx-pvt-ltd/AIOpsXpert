import { BaseApiClient } from './base.client';

export class InventoryClient extends BaseApiClient {
  public static readonly BASE_PATH = 'inventory';
  public static readonly ROUTES = {
    PARTS: 'parts',
    PART_BY_ID: 'parts/:id',
    METRICS: 'metrics',
    INDENTS: 'indents',
    INDENTS_PENDING: 'indents/pending',
    INDENT_BY_ID: 'indents/:id',
    INDENT_APPROVE: 'indents/:id/approve',
    INDENT_REJECT: 'indents/:id/reject',
  } as const;

  async listParts(): Promise<any[]> {
    return this.get<any[]>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.PARTS}`);
  }

  async getPart(id: string): Promise<any> {
    return this.get<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.PART_BY_ID.replace(':id', id)}`);
  }

  async createPart(data: any): Promise<any> {
    return this.post<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.PARTS}`, data);
  }

  async updatePart(id: string, data: any): Promise<any> {
    return this.put<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.PART_BY_ID.replace(':id', id)}`, data);
  }

  async getMetrics(): Promise<any> {
    return this.get<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.METRICS}`);
  }

  // Parts Indent
  async createIndent(data: any): Promise<any> {
    return this.post<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENTS}`, data);
  }

  async listIndents(workOrderId?: string): Promise<any[]> {
    const params = workOrderId ? { workOrderId } : undefined;
    return this.get<any[]>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENTS}`, { params });
  }

  async listPendingIndents(): Promise<any[]> {
    return this.get<any[]>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENTS_PENDING}`);
  }

  async getIndent(id: string): Promise<any> {
    return this.get<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENT_BY_ID.replace(':id', id)}`);
  }

  async approveIndent(id: string, approvedBy: string): Promise<any> {
    return this.patch<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENT_APPROVE.replace(':id', id)}`, { approvedBy });
  }

  async rejectIndent(id: string, rejectedBy: string, reason: string): Promise<any> {
    return this.patch<any>(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENT_REJECT.replace(':id', id)}`, { rejectedBy, reason });
  }
}
