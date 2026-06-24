import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FinancialRepository, CurrencyMaster, ExchangeRate } from '@aiopsxpert/domain';
import { CurrencyMasterEntity, ExchangeRateEntity } from '../entities/financial.entity';

@Injectable()
export class TypeOrmFinancialRepository implements FinancialRepository {
  constructor(
    @InjectRepository(CurrencyMasterEntity)
    private readonly currencyRepo: Repository<CurrencyMasterEntity>,
    @InjectRepository(ExchangeRateEntity)
    private readonly rateRepo: Repository<ExchangeRateEntity>
  ) {}

  async findAllCurrencies(): Promise<CurrencyMaster[]> {
    return this.currencyRepo.find();
  }

  async findCurrencyByCode(code: string): Promise<CurrencyMaster | null> {
    return this.currencyRepo.findOne({ where: { code } });
  }

  async saveCurrency(currency: CurrencyMaster): Promise<CurrencyMaster> {
    return this.currencyRepo.save(currency);
  }

  async findExchangeRates(baseCode: string): Promise<ExchangeRate[]> {
    return this.rateRepo.find({ where: { baseCurrencyCode: baseCode } });
  }

  async findLatestExchangeRate(baseCode: string, targetCode: string): Promise<ExchangeRate | null> {
    return this.rateRepo.findOne({
      where: { baseCurrencyCode: baseCode, targetCurrencyCode: targetCode },
      order: { effectiveDate: 'DESC' }
    });
  }

  async saveExchangeRate(rate: ExchangeRate): Promise<ExchangeRate> {
    return this.rateRepo.save(rate);
  }
}
