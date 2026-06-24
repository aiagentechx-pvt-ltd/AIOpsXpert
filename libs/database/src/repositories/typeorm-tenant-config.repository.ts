import { Repository } from 'typeorm';
import { TenantConfig, TenantConfigRepository } from '@aiopsxpert/domain';
import { TenantConfigEntity } from '../entities/tenant-config.entity';

export class TypeOrmTenantConfigRepository implements TenantConfigRepository {
  constructor(
    private readonly repository: Repository<TenantConfigEntity>
  ) {}

  async findAll(): Promise<TenantConfig[]> {
    const entities = await this.repository.find({
      where: { isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findByTenantId(tenantId: string): Promise<TenantConfig | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async save(config: TenantConfig): Promise<TenantConfig> {
    const entity = this.mapToEntity(config);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  private mapToDomain(entity: TenantConfigEntity): TenantConfig {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      industryType: entity.industryType,
      country: entity.country,
      defaultTimezone: entity.defaultTimezone,
      defaultLocale: entity.defaultLocale,
      defaultCurrency: entity.defaultCurrency,
      pmNumberFormat: entity.pmNumberFormat,
      woNumberFormat: entity.woNumberFormat,
      fiscalYearStartMonth: entity.fiscalYearStartMonth,
      complianceFrameworks: entity.complianceFrameworks,
      enableCalibration: entity.enableCalibration,
      enableOee: entity.enableOee,
      enableLoto: entity.enableLoto,
      enableOfflineMode: entity.enableOfflineMode,
      enforceGpsGeofence: entity.enforceGpsGeofence,
      maxActiveSchedulesPerAsset: entity.maxActiveSchedulesPerAsset,
      pmAutoApproval: entity.pmAutoApproval,
      meterReadingSource: entity.meterReadingSource,
      publicAccessToken: entity.publicAccessToken,
      capabilities: (entity as any).capabilities || [],
    };
  }

  private mapToEntity(domain: TenantConfig): Partial<TenantConfigEntity> {
    return {
      id: domain.id,
      tenantId: domain.tenantId,
      industryType: domain.industryType,
      country: domain.country,
      defaultTimezone: domain.defaultTimezone,
      defaultLocale: domain.defaultLocale,
      defaultCurrency: domain.defaultCurrency,
      pmNumberFormat: domain.pmNumberFormat,
      woNumberFormat: domain.woNumberFormat,
      fiscalYearStartMonth: domain.fiscalYearStartMonth,
      complianceFrameworks: domain.complianceFrameworks,
      enableCalibration: domain.enableCalibration,
      enableOee: domain.enableOee,
      enableLoto: domain.enableLoto,
      enableOfflineMode: domain.enableOfflineMode,
      enforceGpsGeofence: domain.enforceGpsGeofence,
      maxActiveSchedulesPerAsset: domain.maxActiveSchedulesPerAsset,
      pmAutoApproval: domain.pmAutoApproval,
      meterReadingSource: domain.meterReadingSource,
      publicAccessToken: domain.publicAccessToken,
      capabilities: domain.capabilities,
    } as any;
  }
}
