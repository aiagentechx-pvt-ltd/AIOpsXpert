import { BaseApiClient } from './base.client';

export class PmClient extends BaseApiClient {
  public static readonly BASE_PATH = 'pm';

  async listSchedules(): Promise<any[]> {
    return this.get<any[]>(`/${PmClient.BASE_PATH}/schedules`);
  }

  async getSchedule(id: string): Promise<any> {
    return this.get<any>(`/${PmClient.BASE_PATH}/schedules/${id}`);
  }

  async createSchedule(data: any): Promise<any> {
    return this.post<any>(`/${PmClient.BASE_PATH}/schedules`, data);
  }

  async getCalendarData(year: number, month: number): Promise<any[]> {
    return this.get<any[]>(`/${PmClient.BASE_PATH}/calendar?year=${year}&month=${month}`);
  }
}
