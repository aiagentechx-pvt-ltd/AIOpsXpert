import { BaseApiClient } from './base.client';

export class ReportClient extends BaseApiClient {
  public static readonly BASE_PATH = 'reports';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    EXECUTE: ':id/execute',
  } as const;

  async listDefinitions(): Promise<any> {
    return this.get(`/${ReportClient.BASE_PATH}${ReportClient.ROUTES.LIST}`);
  }

  async getDefinition(id: string): Promise<any> {
    return this.get(`/${ReportClient.BASE_PATH}/${ReportClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createDefinition(data: any): Promise<any> {
    return this.post(`/${ReportClient.BASE_PATH}${ReportClient.ROUTES.CREATE}`, data);
  }

  async executeReport(id: string, params: any = {}): Promise<any> {
    return this.get(`/${ReportClient.BASE_PATH}/${ReportClient.ROUTES.EXECUTE.replace(':id', id)}`, { params });
  }
}
