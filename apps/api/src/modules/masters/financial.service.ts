import { Injectable, Inject } from '@nestjs/common';
import { FINANCIAL_REPOSITORY, FinancialRepository, CurrencyMaster, ExchangeRate, TenantContext } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FinancialService {
  constructor(
    @Inject(FINANCIAL_REPOSITORY)
    private readonly financialRepository: FinancialRepository,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listCurrencies(): Promise<CurrencyMaster[]> {
    return this.financialRepository.findAllCurrencies();
  }

  async getExchangeRates(baseCode: string): Promise<ExchangeRate[]> {
    return this.financialRepository.findExchangeRates(baseCode);
  }

  async updateExchangeRate(data: any): Promise<ExchangeRate> {
    return this.financialRepository.saveExchangeRate({
      ...data,
      id: uuidv4(),
      effectiveDate: new Date()
    } as any);
  }
}
