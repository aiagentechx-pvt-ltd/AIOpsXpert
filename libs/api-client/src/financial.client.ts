import { BaseApiClient } from './base.client';

export class FinancialClient extends BaseApiClient {
  public static readonly BASE_PATH = 'masters';
  public static readonly ROUTES = {
    CURRENCIES: 'currencies',
    EXCHANGE_RATES_BY_BASE: 'exchange-rates/:baseCode',
    EXCHANGE_RATES: 'exchange-rates',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listCurrencies(): Promise<any[]> {
    return this.get<any[]>(`/${FinancialClient.BASE_PATH}/${FinancialClient.ROUTES.CURRENCIES}`);
  }

  async getExchangeRates(baseCode: string): Promise<any[]> {
    return this.get<any[]>(`/${FinancialClient.BASE_PATH}/${FinancialClient.ROUTES.EXCHANGE_RATES_BY_BASE.replace(':baseCode', baseCode)}`);
  }

  async updateExchangeRate(data: any): Promise<any> {
    return this.post<any>(`/${FinancialClient.BASE_PATH}/${FinancialClient.ROUTES.EXCHANGE_RATES}`, data);
  }
}
