import { BaseApiClient } from './base.client';

export class BillingClient extends BaseApiClient {
  public static readonly BASE_PATH = 'billing';
  public static readonly ROUTES = {
    PLANS: 'plans',
    SUBSCRIPTION: 'subscription',
    USAGE: 'usage',
    SUBSCRIPTIONS: 'subscriptions',
    CANCEL: 'subscriptions/current/cancel',
  } as const;

  async getPlans(): Promise<any> {
    return this.get(`/${BillingClient.BASE_PATH}/${BillingClient.ROUTES.PLANS}`);
  }

  async getSubscription(): Promise<any> {
    return this.get(`/${BillingClient.BASE_PATH}/${BillingClient.ROUTES.SUBSCRIPTION}`);
  }

  async getUsage(): Promise<any> {
    return this.get(`/${BillingClient.BASE_PATH}/${BillingClient.ROUTES.USAGE}`);
  }

  async createSubscription(planId: string, notifyPhone?: string, notifyEmail?: string): Promise<{
    subscriptionId: string;
    checkoutUrl: string;
    status: string;
  }> {
    return this.post(`/${BillingClient.BASE_PATH}/${BillingClient.ROUTES.SUBSCRIPTIONS}`, { planId, notifyPhone, notifyEmail });
  }

  async cancelSubscription(immediate = false): Promise<{ cancelled: boolean; atPeriodEnd: boolean }> {
    return this.post(`/${BillingClient.BASE_PATH}/${BillingClient.ROUTES.CANCEL}`, { immediate });
  }
}
