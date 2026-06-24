import { CurrencyMaster, ExchangeRate } from './index';

export interface FinancialRepository {
  findAllCurrencies(): Promise<CurrencyMaster[]>;
  findCurrencyByCode(code: string): Promise<CurrencyMaster | null>;
  saveCurrency(currency: CurrencyMaster): Promise<CurrencyMaster>;
  
  findExchangeRates(baseCode: string): Promise<ExchangeRate[]>;
  findLatestExchangeRate(baseCode: string, targetCode: string): Promise<ExchangeRate | null>;
  saveExchangeRate(rate: ExchangeRate): Promise<ExchangeRate>;
}
