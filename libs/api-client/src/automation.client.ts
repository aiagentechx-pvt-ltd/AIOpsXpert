import { BaseApiClient } from './base.client';

export class AutomationClient extends BaseApiClient {
  public static readonly BASE_PATH = 'automations';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    UPDATE: ':id',
    TOGGLE: ':id/toggle',
  } as const;

  async listRules(): Promise<any[]> {
    return this.get<any[]>(`/${AutomationClient.BASE_PATH}${AutomationClient.ROUTES.LIST}`);
  }

  async getRuleById(id: string): Promise<any> {
    return this.get<any>(`/${AutomationClient.BASE_PATH}/${AutomationClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createRule(data: any): Promise<any> {
    return this.post(`/${AutomationClient.BASE_PATH}${AutomationClient.ROUTES.CREATE}`, data);
  }

  async updateRule(id: string, data: any): Promise<any> {
    return this.put(`/${AutomationClient.BASE_PATH}/${AutomationClient.ROUTES.UPDATE.replace(':id', id)}`, data);
  }

  async toggleActive(id: string, isActive: boolean): Promise<any> {
    return this.put(`/${AutomationClient.BASE_PATH}/${AutomationClient.ROUTES.TOGGLE.replace(':id', id)}`, { isActive });
  }
}
