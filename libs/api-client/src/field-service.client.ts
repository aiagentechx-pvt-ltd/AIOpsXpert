import { BaseApiClient } from './base.client';

export class FieldServiceClient extends BaseApiClient {
  public static readonly BASE_PATH = 'field-service';
  public static readonly ROUTES = {
    TRAVEL_LOGS: 'travel-logs/:workOrderId',
    DISPATCH_SNAPSHOT: 'dispatch/snapshot',
    START_TRAVEL: 'start-travel',
    CHECK_IN: 'check-in',
  } as const;

  async getTravelLogs(workOrderId: string): Promise<any[]> {
    return this.get<any[]>(`/${FieldServiceClient.BASE_PATH}/${FieldServiceClient.ROUTES.TRAVEL_LOGS.replace(':workOrderId', workOrderId)}`);
  }

  async getDispatchSnapshot(): Promise<any> {
    return this.get<any>(`/${FieldServiceClient.BASE_PATH}/${FieldServiceClient.ROUTES.DISPATCH_SNAPSHOT}`);
  }

  async startTravel(data: any): Promise<any> {
    return this.post<any>(`/${FieldServiceClient.BASE_PATH}/${FieldServiceClient.ROUTES.START_TRAVEL}`, data);
  }

  async checkIn(data: any): Promise<any> {
    return this.post<any>(`/${FieldServiceClient.BASE_PATH}/${FieldServiceClient.ROUTES.CHECK_IN}`, data);
  }
}
