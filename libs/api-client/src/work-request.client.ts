import { BaseApiClient } from './base.client';

export class WorkRequestClient extends BaseApiClient {
  public static readonly BASE_PATH = 'work-requests';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    UPDATE_STATUS: ':id/status',
    CONVERT: ':id/convert',
  } as const;

  async listWorkRequests(): Promise<any[]> {
    return this.get<any[]>(`/${WorkRequestClient.BASE_PATH}${WorkRequestClient.ROUTES.LIST}`);
  }

  async getWorkRequest(id: string): Promise<any> {
    return this.get<any>(`/${WorkRequestClient.BASE_PATH}/${WorkRequestClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createWorkRequest(data: any): Promise<any> {
    return this.post<any>(`/${WorkRequestClient.BASE_PATH}${WorkRequestClient.ROUTES.CREATE}`, data);
  }

  async updateStatus(id: string, data: { status: string; rejectedReason?: string }): Promise<any> {
    return this.patch<any>(`/${WorkRequestClient.BASE_PATH}/${WorkRequestClient.ROUTES.UPDATE_STATUS.replace(':id', id)}`, data);
  }

  async convertToWorkOrder(id: string): Promise<any> {
    return this.post<any>(`/${WorkRequestClient.BASE_PATH}/${WorkRequestClient.ROUTES.CONVERT.replace(':id', id)}`);
  }
}
