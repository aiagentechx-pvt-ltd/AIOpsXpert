import { In, Repository } from 'typeorm';
import { Asset, AssetRepository } from '@aiopsxpert/domain';
import { AssetEntity } from '../entities/asset.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

export class TypeOrmAssetRepository implements AssetRepository {
  constructor(private readonly repository: Repository<AssetEntity>) {}

  async findById(tenantId: string, id: string): Promise<Asset | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, id, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByIdForUpdate(tenantId: string, id: string): Promise<Asset | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, id, isDeleted: false }, lock: { mode: 'pessimistic_write' } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByIds(tenantId: string, ids: string[]): Promise<Asset[]> {
    if (ids.length === 0) return [];
    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository.find({ where: { tenantId, id: In(ids), isDeleted: false } }),
    );
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async countByTenant(tenantId: string): Promise<number> {
    return inUnitOfWork(this.repository, (repository) => repository.count({ where: { tenantId, isDeleted: false } }));
  }

  async findByTenant(tenantId: string, options?: { skip?: number; take?: number }): Promise<{ items: Asset[]; total: number }> {
    const [entities, total] = await inUnitOfWork(this.repository, (repository) =>
      repository.findAndCount({
        where: { tenantId, isDeleted: false },
        take: options?.take ?? 20,
        skip: options?.skip ?? 0,
        order: { createdAt: 'DESC' },
      }),
    );

    return {
      items: entities.map((entity) => this.mapToDomain(entity)),
      total,
    };
  }

  async search(tenantId: string, term: string): Promise<Asset[]> {
    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository
        .createQueryBuilder('asset')
        .where('asset.tenantId = :tenantId', { tenantId })
        .andWhere('asset.isDeleted = false')
        .andWhere('(asset.name ILIKE :term OR asset.serialNumber ILIKE :term)', { term: `%${term}%` })
        .getMany(),
    );

    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findAll(tenantId: string, options?: { categoryId?: string; limit?: number; offset?: number }): Promise<Asset[]> {
    const where: any = { tenantId, isDeleted: false };
    if (options?.categoryId) {
      where.categoryId = options.categoryId;
    }

    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository.find({
        where,
        take: options?.limit ?? 20,
        skip: options?.offset ?? 0,
        order: { createdAt: 'DESC' },
      }),
    );

    return entities.map((entity) => this.mapToDomain(entity));
  }

  async listAllByTenant(tenantId: string): Promise<Asset[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async sumOwnershipCostByTenant(tenantId: string): Promise<number> {
    const result = await inUnitOfWork(this.repository, (repository) =>
      repository
        .createQueryBuilder('asset')
        .select('COALESCE(SUM(CAST(asset.ownershipCostPerMonth AS DECIMAL)), 0)', 'total')
        .where('asset.tenantId = :tenantId', { tenantId })
        .andWhere('asset.isDeleted = false')
        .andWhere('asset.ownershipCostPerMonth IS NOT NULL')
        .getRawOne<{ total: string }>(),
    );
    return parseFloat(result?.total ?? '0');
  }

  async save(asset: Asset): Promise<Asset> {
    const entity = this.mapToEntity(asset);
    const saved = await inUnitOfWork(this.repository, (repository) => repository.save(entity));
    return this.mapToDomain(saved);
  }

  async findByCategory(tenantId: string, categoryId: string): Promise<Asset[]> {
    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository.find({ where: { tenantId, categoryId, isDeleted: false } }),
    );
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findBySerialNumber(tenantId: string, serialNumber: string): Promise<Asset | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, serialNumber, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async softDelete(tenantId: string, id: string): Promise<void> {
    await inUnitOfWork(this.repository, (repository) =>
      repository.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() }),
    );
  }

  private mapToDomain(entity: AssetEntity): Asset {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      categoryId: entity.categoryId,
      assetType: entity.assetType,
      serialNumber: entity.serialNumber,
      siteId: entity.siteId,
      parentAssetId: entity.parentAssetId,
      status: entity.status,
      mobility: entity.mobility,
      deployment: entity.deployment,
      ownership: entity.ownership,
      ownershipVendor: entity.ownershipVendor,
      ownershipContractRef: entity.ownershipContractRef ?? undefined,
      ownershipStartDate: entity.ownershipStartDate,
      ownershipEndDate: entity.ownershipEndDate,
      currencyCode: entity.currencyCode,
      ownershipCostPerMonth: entity.ownershipCostPerMonth ? Number(entity.ownershipCostPerMonth) : undefined,
      grnReferenceId: entity.grnReferenceId,
      commissioningDate: entity.commissioningDate,
      installationDate: entity.installationDate,
      manufacturer: entity.manufacturer,
      model: entity.model,
      warrantyExpiry: entity.warrantyExpiry,
      requiresCalibration: entity.requiresCalibration,
      calibrationStatus: entity.calibrationStatus,
      nextCalibrationDate: entity.nextCalibrationDate,
      gpsEnabled: entity.gpsEnabled,
      latitude: entity.latitude ? Number(entity.latitude) : undefined,
      longitude: entity.longitude ? Number(entity.longitude) : undefined,
      qrCode: entity.qrCode,
      nfcTag: entity.nfcTag,
      customAttributes: entity.customAttributes,
      isDeleted: entity.isDeleted,
      deletedAt: entity.deletedAt,
      // The database sets these three, so mapToEntity leaves them out.
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      version: entity.version,
    };
  }

  private mapToEntity(domain: Asset): AssetEntity {
    const entity = new AssetEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.categoryId = domain.categoryId;
    entity.assetType = domain.assetType;
    entity.serialNumber = domain.serialNumber;
    entity.siteId = domain.siteId;
    entity.parentAssetId = domain.parentAssetId;
    entity.status = domain.status;
    entity.mobility = domain.mobility;
    entity.deployment = domain.deployment;
    entity.ownership = domain.ownership;
    entity.ownershipVendor = domain.ownershipVendor;
    // Null, because TypeORM leaves a column as it is when its value is undefined.
    entity.ownershipContractRef = domain.ownershipContractRef ?? null;
    entity.ownershipStartDate = domain.ownershipStartDate;
    entity.ownershipEndDate = domain.ownershipEndDate;
    entity.currencyCode = domain.currencyCode;
    entity.ownershipCostPerMonth = domain.ownershipCostPerMonth;
    entity.grnReferenceId = domain.grnReferenceId;
    entity.commissioningDate = domain.commissioningDate;
    entity.installationDate = domain.installationDate;
    entity.manufacturer = domain.manufacturer;
    entity.model = domain.model;
    entity.warrantyExpiry = domain.warrantyExpiry;
    entity.requiresCalibration = domain.requiresCalibration;
    entity.calibrationStatus = domain.calibrationStatus;
    entity.nextCalibrationDate = domain.nextCalibrationDate;
    entity.gpsEnabled = domain.gpsEnabled;
    entity.latitude = domain.latitude;
    entity.longitude = domain.longitude;
    entity.qrCode = domain.qrCode;
    entity.nfcTag = domain.nfcTag;
    entity.customAttributes = domain.customAttributes;
    entity.isDeleted = domain.isDeleted ?? false;
    entity.deletedAt = domain.deletedAt;
    return entity;
  }
}
