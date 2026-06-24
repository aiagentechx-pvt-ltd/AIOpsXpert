import { BaseApiClient } from './base.client';

export class OeeClient extends BaseApiClient {
  public static readonly BASE_PATH = 'oee';
  public static readonly ROUTES = {
    SUMMARY: 'summary',
    DOWNTIME: 'downtime',
    DOWNTIME_ASSET: 'downtime/:assetId',
    TREND: 'trend',
    BENCHMARK: 'benchmark',
  } as const;

  async getOeeSummary(siteId?: string, from?: string, to?: string): Promise<any[]> {
    const params: Record<string, string> = {};
    if (siteId) params.siteId = siteId;
    if (from) params.from = from;
    if (to) params.to = to;
    
    return this.get<any[]>(`/${OeeClient.BASE_PATH}/${OeeClient.ROUTES.SUMMARY}`, { params });
  }

  async logDowntime(data: any): Promise<any> {
    return this.post(`/${OeeClient.BASE_PATH}/${OeeClient.ROUTES.DOWNTIME}`, data);
  }

  async getDowntimeEvents(assetId: string): Promise<any[]> {
    return this.get<any[]>(`/${OeeClient.BASE_PATH}/${OeeClient.ROUTES.DOWNTIME_ASSET.replace(':assetId', assetId)}`);
  }

  async getOeeTrend(assetId: string, period: 'daily' | 'weekly' | 'monthly' = 'daily', days: number = 30): Promise<any[]> {
    return this.get<any[]>(`/${OeeClient.BASE_PATH}/${OeeClient.ROUTES.TREND}`, { params: { assetId, period, days: days.toString() } });
  }

  async getBenchmark(groupBy: 'site' | 'assetType' = 'site', days: number = 30): Promise<any[]> {
    return this.get<any[]>(`/${OeeClient.BASE_PATH}/${OeeClient.ROUTES.BENCHMARK}`, { params: { groupBy, days: days.toString() } });
  }
}
