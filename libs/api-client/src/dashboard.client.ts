import { BaseApiClient } from './base.client';
import { DashboardResponse, BaseResponse } from '@aiopsxpert/api-contracts';

export class DashboardClient extends BaseApiClient {
  public static readonly BASE_PATH = 'dashboard';
  public static readonly ROUTES = {
    METRICS: '',
  } as const;

  public async getMetrics(siteId?: string): Promise<DashboardResponse> {
    const query = siteId ? `?siteId=${siteId}` : '';
    const res = await this.get<BaseResponse<DashboardResponse>>(`/${DashboardClient.BASE_PATH}${DashboardClient.ROUTES.METRICS}${query}`);
    return res.data!;
  }
}
