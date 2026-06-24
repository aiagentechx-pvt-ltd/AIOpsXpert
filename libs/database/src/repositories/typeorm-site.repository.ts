import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Site, SiteRepository } from '@aiopsxpert/domain';
import { SiteEntity } from '../entities/site.entity';

@Injectable()
export class TypeOrmSiteRepository implements SiteRepository {
  constructor(
    @InjectRepository(SiteEntity)
    private readonly repository: Repository<SiteEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<Site | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findAll(tenantId: string): Promise<Site[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
      order: { name: 'ASC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async countActive(tenantId: string): Promise<number> {
    return this.repository.count({
      where: { tenantId, isDeleted: false }
    });
  }

  async save(site: Site): Promise<Site> {
    const entity = this.mapToEntity(site);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByType(tenantId: string, siteType: any): Promise<Site[]> {
    const entities = await this.repository.find({
      where: { tenantId, siteType, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async softDelete(tenantId: string, id: string): Promise<void> {
    await this.repository.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  private mapToDomain(entity: SiteEntity): Site {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      address: entity.address,
      latitude: Number(entity.latitude),
      longitude: Number(entity.longitude),
      siteType: entity.siteType,
      geofenceRadiusMeters: entity.geofenceRadiusMeters,
      accessInstructions: entity.accessInstructions,
      operatingHours: entity.operatingHours,
      contactName: entity.contactName,
      contactPhone: entity.contactPhone,
      isDeleted: entity.isDeleted,
      deletedAt: entity.deletedAt
    };
  }

  private mapToEntity(domain: Site): SiteEntity {
    const entity = new SiteEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.address = domain.address;
    entity.latitude = domain.latitude;
    entity.longitude = domain.longitude;
    entity.siteType = domain.siteType;
    entity.geofenceRadiusMeters = domain.geofenceRadiusMeters;
    entity.accessInstructions = domain.accessInstructions;
    entity.operatingHours = domain.operatingHours;
    entity.contactName = domain.contactName;
    entity.contactPhone = domain.contactPhone;
    entity.isDeleted = domain.isDeleted ?? false;
    entity.deletedAt = domain.deletedAt;
    return entity;
  }
}
