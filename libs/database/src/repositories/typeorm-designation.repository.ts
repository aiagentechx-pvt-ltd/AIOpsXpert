import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Designation, DesignationRepository, DesignationTier, RoleType } from '@aiopsxpert/domain';
import { DesignationEntity } from '../entities/designation.entity';
import { updateKeepingIdentity } from './safe-updates';

@Injectable()
export class TypeOrmDesignationRepository implements DesignationRepository {
  constructor(
    @InjectRepository(DesignationEntity)
    private readonly repository: Repository<DesignationEntity>,
  ) {}

  async create(designation: Designation): Promise<Designation> {
    const entity = this.mapToEntity(designation);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<Designation[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
    });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<Designation | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByCode(tenantId: string, code: string): Promise<Designation | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, code, isDeleted: false },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByTier(tenantId: string, tier: DesignationTier): Promise<Designation[]> {
    const entities = await this.repository.find({
      where: { tenantId, tier, isDeleted: false },
    });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findByRoleType(tenantId: string, roleType: RoleType): Promise<Designation[]> {
    // Note: This requires JSONB containment query in TypeORM
    const entities = await this.repository
      .createQueryBuilder('d')
      .where('d.tenantId = :tenantId', { tenantId })
      .andWhere('d.isDeleted = false')
      .andWhere('d.defaultRoleTypes @> :roleType', { roleType: JSON.stringify([roleType]) })
      .getMany();

    return entities.map((e) => this.mapToDomain(e));
  }

  async update(tenantId: string, id: string, updates: Partial<Omit<Designation, 'id' | 'tenantId'>>): Promise<Designation> {
    await updateKeepingIdentity(this.repository, { tenantId, id }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Designation not found after update');
    return updated;
  }

  async deactivate(tenantId: string, id: string): Promise<void> {
    await this.repository.update({ tenantId, id }, { isActive: false });
  }

  private mapToDomain(entity: DesignationEntity): Designation {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      code: entity.code,
      defaultRoleTypes: entity.defaultRoleTypes,
      tier: entity.tier,
      isActive: entity.isActive,
    };
  }

  private mapToEntity(domain: Designation): DesignationEntity {
    const entity = new DesignationEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.code = domain.code;
    entity.defaultRoleTypes = domain.defaultRoleTypes;
    entity.tier = domain.tier;
    entity.isActive = domain.isActive;
    return entity;
  }
}
