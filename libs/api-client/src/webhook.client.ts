import { BaseApiClient } from './base.client';

export class WebhookClient extends BaseApiClient {
  public static readonly BASE_PATH = 'webhooks';
  public static readonly ROUTES = {
    SUBSCRIPTIONS: 'subscriptions',
    GET_ONE: 'subscriptions/:id',
    DELETE: 'subscriptions/:id',
  } as const;

  async listSubscriptions(): Promise<any[]> {
    return this.get<any[]>(`/${WebhookClient.BASE_PATH}/${WebhookClient.ROUTES.SUBSCRIPTIONS}`);
  }

  async register(data: { url: string; eventTypes: string[]; description?: string }): Promise<any> {
    return this.post<any>(`/${WebhookClient.BASE_PATH}/${WebhookClient.ROUTES.SUBSCRIPTIONS}`, data);
  }

  async getSubscription(id: string): Promise<any> {
    return this.get<any>(`/${WebhookClient.BASE_PATH}/${WebhookClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async deleteSubscription(id: string): Promise<void> {
    return this.delete<void>(`/${WebhookClient.BASE_PATH}/${WebhookClient.ROUTES.DELETE.replace(':id', id)}`);
  }
}
