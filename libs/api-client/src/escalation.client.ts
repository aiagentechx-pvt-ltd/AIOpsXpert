import { BaseApiClient } from './base.client';

export class EscalationClient extends BaseApiClient {
  public static readonly BASE_PATH = 'escalation-rules';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    UPDATE: ':id',
    DELETE: ':id',
    ACTIVE_ESCALATIONS: '/escalations/active',
  } as const;

  async getRules(): Promise<any[]> {
    return this.get<any[]>(`/${EscalationClient.BASE_PATH}${EscalationClient.ROUTES.LIST}`);
  }

  async getRule(id: string): Promise<any> {
    return this.get<any>(`/${EscalationClient.BASE_PATH}/${EscalationClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createRule(payload: any): Promise<any> {
    return this.post<any>(`/${EscalationClient.BASE_PATH}${EscalationClient.ROUTES.CREATE}`, payload);
  }

  async updateRule(id: string, payload: any): Promise<any> {
    return this.put<any>(`/${EscalationClient.BASE_PATH}/${EscalationClient.ROUTES.UPDATE.replace(':id', id)}`, payload);
  }

  async deleteRule(id: string): Promise<void> {
    return this.delete<void>(`/${EscalationClient.BASE_PATH}/${EscalationClient.ROUTES.DELETE.replace(':id', id)}`);
  }

  async getActiveEscalations(): Promise<any[]> {
    return this.get<any[]>(`${EscalationClient.ROUTES.ACTIVE_ESCALATIONS}`);
  }
}
