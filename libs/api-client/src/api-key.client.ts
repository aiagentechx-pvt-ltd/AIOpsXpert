import { BaseApiClient } from './base.client';

export class ApiKeyClient extends BaseApiClient {
  public static readonly BASE_PATH = 'api-keys';
  public static readonly ROUTES = {
    LIST: '',
    CREATE: '',
    REVOKE: ':id',
  } as const;

  async listKeys(): Promise<any[]> {
    return this.get<any[]>(`/${ApiKeyClient.BASE_PATH}${ApiKeyClient.ROUTES.LIST}`);
  }

  async createKey(data: { name: string; scope: string }): Promise<{ key: string; record: any }> {
    return this.post<{ key: string; record: any }>(`/${ApiKeyClient.BASE_PATH}${ApiKeyClient.ROUTES.CREATE}`, data);
  }

  async revokeKey(id: string): Promise<void> {
    return this.delete<void>(`/${ApiKeyClient.BASE_PATH}/${ApiKeyClient.ROUTES.REVOKE.replace(':id', id)}`);
  }
}
