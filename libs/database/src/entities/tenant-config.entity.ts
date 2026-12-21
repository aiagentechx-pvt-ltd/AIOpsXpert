import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { IndustryType, TenantConfig } from '@aiopsxpert/domain';

@Entity({ name: 'tenant_config' })
// The migration owns idx_tenant_config_capabilities_gin on GIN (capabilities jsonb_path_ops): @Index cannot express a GIN index.
@Index('idx_tenant_config_capabilities_gin', { synchronize: false })
export class TenantConfigEntity extends BaseTenantEntity implements Omit<TenantConfig, keyof BaseTenantEntity> {
  @Column({ type: 'enum', enum: IndustryType, default: IndustryType.General })
  industryType!: IndustryType;

  @Column({ type: 'varchar', length: 2 })
  country!: string;

  @Column({ name: 'default_timezone', type: 'varchar', length: 50 })
  defaultTimezone!: string;

  @Column({ name: 'default_locale', type: 'varchar', length: 10 })
  defaultLocale!: string;

  @Column({ name: 'default_currency', type: 'varchar', length: 3 })
  defaultCurrency!: string;

  @Column({ name: 'pm_number_format', type: 'varchar', length: 100 })
  pmNumberFormat!: string;

  @Column({ name: 'wo_number_format', type: 'varchar', length: 100 })
  woNumberFormat!: string;

  @Column({ name: 'fiscal_year_start_month', type: 'int' })
  fiscalYearStartMonth!: number;

  @Column({ name: 'compliance_frameworks', type: 'jsonb', default: '[]' })
  complianceFrameworks!: string[];

  /**
   * Runtime feature toggles. Backfilled from the legacy booleans below
   * during migration; new code reads this list via `@RequiresCapability`.
   */
  @Column({ name: 'capabilities', type: 'jsonb', default: '[]' })
  capabilities!: string[];

  @Column({ name: 'enable_calibration', default: false })
  enableCalibration!: boolean;

  @Column({ name: 'enable_oee', default: false })
  enableOee!: boolean;

  @Column({ name: 'enable_loto', default: false })
  enableLoto!: boolean;

  @Column({ name: 'enable_offline_mode', default: true })
  enableOfflineMode!: boolean;

  @Column({ name: 'enforce_gps_geofence', default: false })
  enforceGpsGeofence!: boolean;

  @Column({ name: 'max_active_schedules_per_asset', type: 'int', default: 10 })
  maxActiveSchedulesPerAsset!: number;

  @Column({ name: 'pm_auto_approval', default: true })
  pmAutoApproval!: boolean;

  @Column({ name: 'meter_reading_source', type: 'varchar', length: 20, default: 'manual' })
  meterReadingSource!: 'manual' | 'iot' | 'both';

  @Column({ name: 'public_access_token', type: 'varchar', length: 100, nullable: true })
  @Index({ unique: true })
  publicAccessToken?: string;

  @Column({ name: 'contact_email', type: 'varchar', length: 255, nullable: true })
  contactEmail?: string;

  @Column({ name: 'air_gapped_mode', default: false })
  airGappedMode!: boolean;
}
