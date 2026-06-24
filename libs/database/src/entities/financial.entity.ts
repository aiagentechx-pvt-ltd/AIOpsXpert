import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'currency_master' })
export class CurrencyMasterEntity {

  @PrimaryColumn({ length: 3 })
  code!: string; // e.g. USD, EUR, INR

  @Column({ length: 10 })
  symbol!: string;

  @Column()
  name!: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}

@Entity({ name: 'exchange_rate' })
@Index(['baseCurrencyCode', 'targetCurrencyCode', 'effectiveDate'])
export class ExchangeRateEntity {

  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'base_currency_code', length: 3 })
  baseCurrencyCode!: string;

  @Column({ name: 'target_currency_code', length: 3 })
  targetCurrencyCode!: string;

  @Column({ type: 'numeric', precision: 18, scale: 6 })
  rate!: number;

  @Column({ name: 'effective_date', type: 'date' })
  effectiveDate!: Date;

  @Column()
  source!: string; // e.g., 'OpenExchangeRates'
}
