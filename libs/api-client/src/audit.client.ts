import { BaseApiClient } from './base.client';

export class AuditClient extends BaseApiClient {
  public static readonly BASE_PATH = 'audit';
  public static readonly ROUTES = {
    LOGS: 'logs',
    ENTITY_LOGS: 'logs/:entityType/:entityId',
    SIGNATURES: 'signatures',
    ENTITY_SIGNATURES: 'signatures/:entityType/:entityId',
  } as const;

  async getLogs(params?: { skip?: number; take?: number; entityType?: string; userId?: string }): Promise<any> {
    const queryParams = new URLSearchParams();
    if (params?.skip !== undefined) queryParams.append('skip', params.skip.toString());
    if (params?.take !== undefined) queryParams.append('take', params.take.toString());
    if (params?.entityType) queryParams.append('entityType', params.entityType);
    if (params?.userId) queryParams.append('userId', params.userId);
    const queryString = queryParams.toString();
    return this.get<any>(`/${AuditClient.BASE_PATH}/${AuditClient.ROUTES.LOGS}${queryString ? `?${queryString}` : ''}`);
  }

  async getEntityLogs(entityType: string, entityId: string): Promise<any[]> {
    return this.get<any[]>(`/${AuditClient.BASE_PATH}/${AuditClient.ROUTES.ENTITY_LOGS.replace(':entityType', entityType).replace(':entityId', entityId)}`);
  }

  async recordSignature(data: any): Promise<any> {
    return this.post<any>(`/${AuditClient.BASE_PATH}/${AuditClient.ROUTES.SIGNATURES}`, data);
  }

  async getEntitySignatures(entityType: string, entityId: string): Promise<any[]> {
    return this.get<any[]>(`/${AuditClient.BASE_PATH}/${AuditClient.ROUTES.ENTITY_SIGNATURES.replace(':entityType', entityType).replace(':entityId', entityId)}`);
  }
}
