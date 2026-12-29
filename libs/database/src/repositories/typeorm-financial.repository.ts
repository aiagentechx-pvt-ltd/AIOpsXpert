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
    private readonly rateRepo: Repository<ExchangeRateEntity>,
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
    const entities = await this.rateRepo.find({ where: { baseCurrencyCode: baseCode } });
    return entities.map((entity) => this.mapToExchangeRateDomain(entity));
  }

  async findLatestExchangeRate(baseCode: string, targetCode: string): Promise<ExchangeRate | null> {
    const entity = await this.rateRepo.findOne({
      where: { baseCurrencyCode: baseCode, targetCurrencyCode: targetCode },
      order: { effectiveDate: 'DESC' },
    });
    return entity ? this.mapToExchangeRateDomain(entity) : null;
  }

  async saveExchangeRate(rate: ExchangeRate): Promise<ExchangeRate> {
    const saved = await this.rateRepo.save(rate);
    return this.mapToExchangeRateDomain(saved);
  }

  private mapToExchangeRateDomain(entity: ExchangeRateEntity): ExchangeRate {
    return {
      id: entity.id,
      baseCurrencyCode: entity.baseCurrencyCode,
      targetCurrencyCode: entity.targetCurrencyCode,
      rate: Number(entity.rate),
      effectiveDate: entity.effectiveDate,
      source: entity.source,
    };
  }
}
