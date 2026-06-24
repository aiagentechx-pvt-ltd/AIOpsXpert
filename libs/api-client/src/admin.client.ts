import { BaseApiClient } from './base.client';

export class AdminClient extends BaseApiClient {
  public static readonly BASE_PATH = 'admin';
  public static readonly ROUTES = {
    HEALTH_SCORES: 'health-scores',
  } as const;

  async getHealthScores(): Promise<any[]> {
    // For admin endpoints, we might not pass tenantId, or pass a super-admin token
    return this.get<any[]>(`/${AdminClient.BASE_PATH}/${AdminClient.ROUTES.HEALTH_SCORES}`);
  }
}
