import { BaseApiClient, RequestOptions } from './base.client';
import { ProcessPaymentRequest } from '@aiopsxpert/api-contracts';

export class PaymentClient extends BaseApiClient {
  public static readonly BASE_PATH = 'payments';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    SUMMARY: 'summary',
    PROCESS: '',
  } as const;

  async listPayments(options?: RequestOptions) {
    return this.get<any>(`/${PaymentClient.BASE_PATH}${PaymentClient.ROUTES.LIST}`, options);
  }

  async getPayment(id: string, options?: RequestOptions) {
    return this.get<any>(`/${PaymentClient.BASE_PATH}/${PaymentClient.ROUTES.GET_ONE.replace(':id', id)}`, options);
  }

  async getSummary(options?: RequestOptions) {
    return this.get<any>(`/${PaymentClient.BASE_PATH}/${PaymentClient.ROUTES.SUMMARY}`, options);
  }

  async processPayment(body: ProcessPaymentRequest, options?: RequestOptions) {
    return this.post<any>(`/${PaymentClient.BASE_PATH}${PaymentClient.ROUTES.PROCESS}`, body, options);
  }
}
