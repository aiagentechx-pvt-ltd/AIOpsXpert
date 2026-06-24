import { BaseApiClient } from './base.client';

export class IotClient extends BaseApiClient {
  public static readonly BASE_PATH = 'iot';
  public static readonly ROUTES = {
    POWER_CONSUMPTION: 'power-consumption',
  } as const;

  async getPowerConsumption(params: URLSearchParams): Promise<any> {
    return this.get<any>(`/${IotClient.BASE_PATH}/${IotClient.ROUTES.POWER_CONSUMPTION}?${params.toString()}`);
  }
}
