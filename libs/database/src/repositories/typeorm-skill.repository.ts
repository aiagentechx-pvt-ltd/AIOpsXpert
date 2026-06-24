import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { Skill, SkillRepository, UserSkill, AssetCategorySkillRequirement } from '@aiopsxpert/domain';
import { SkillEntity } from '../entities/skill.entity';
import { UserSkillEntity } from '../entities/user-skill.entity';
import { SkillRequirementEntity } from '../entities/skill-requirement.entity';

@Injectable()
export class TypeOrmSkillRepository implements SkillRepository {
  constructor(
    @InjectRepository(SkillEntity)
    private readonly skillRepository: Repository<SkillEntity>,
    @InjectRepository(UserSkillEntity)
    private readonly userSkillRepository: Repository<UserSkillEntity>,
    @InjectRepository(SkillRequirementEntity)
    private readonly requirementRepository: Repository<SkillRequirementEntity>
  ) {}

  // Skill catalog CRUD
  async createSkill(skill: Skill): Promise<Skill> {
    const entity = this.mapToEntity(skill);
    const saved = await this.skillRepository.save(entity);
    return this.mapToDomain(saved);
  }

  async findSkillsByTenant(tenantId: string): Promise<Skill[]> {
    const entities = await this.skillRepository.find({
      where: { tenantId, isDeleted: false }
    });
    return entities.map(e => this.mapToDomain(e));
  }

  async findSkillById(tenantId: string, id: string): Promise<Skill | null> {
    const entity = await this.skillRepository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findSkillByCode(tenantId: string, code: string): Promise<Skill | null> {
    const entity = await this.skillRepository.findOne({
      where: { tenantId, code, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async updateSkill(tenantId: string, id: string, updates: Partial<Omit<Skill, 'id' | 'tenantId'>>): Promise<Skill> {
    await this.skillRepository.update({ tenantId, id }, updates);
    const updated = await this.findSkillById(tenantId, id);
    if (!updated) throw new Error('Skill not found after update');
    return updated;
  }

  async deactivateSkill(tenantId: string, id: string): Promise<void> {
    await this.skillRepository.update({ tenantId, id }, { isActive: false });
  }

  // User-skill mapping
  async assignSkillToUser(userSkill: UserSkill): Promise<UserSkill> {
    const entity = this.mapUserSkillToEntity(userSkill);
    const saved = await this.userSkillRepository.save(entity);
    return this.mapUserSkillToDomain(saved);
  }

  async findUserSkills(tenantId: string, userId: string): Promise<UserSkill[]> {
    const entities = await this.userSkillRepository.find({
      where: { tenantId, userId, isDeleted: false },
      relations: ['skill']
    });
    return entities.map(e => this.mapUserSkillToDomain(e));
  }

  async findUsersWithSkill(tenantId: string, skillId: string, minProficiency?: number): Promise<UserSkill[]> {
    const entities = await this.userSkillRepository.find({
      where: { 
        tenantId, 
        skillId, 
        proficiencyLevel: minProficiency ? MoreThanOrEqual(minProficiency) : MoreThanOrEqual(0),
        isDeleted: false 
      }
    });
    return entities.map(e => this.mapUserSkillToDomain(e));
  }

  async findExpiredCertifications(tenantId: string, asOfDate: Date): Promise<UserSkill[]> {
    // CERT implementation logic here
    return []; // Placeholder
  }

  async updateUserSkill(tenantId: string, id: string, updates: Partial<Omit<UserSkill, 'id' | 'tenantId'>>): Promise<UserSkill> {
    await this.userSkillRepository.update({ tenantId, id }, updates);
    const updated = await this.userSkillRepository.findOne({ where: { tenantId, id } });
    if (!updated) throw new Error('User skill not found');
    return this.mapUserSkillToDomain(updated);
  }

  async removeUserSkill(tenantId: string, id: string): Promise<void> {
    await this.userSkillRepository.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  // Asset category ↔ skill requirements
  async createRequirement(requirement: AssetCategorySkillRequirement): Promise<AssetCategorySkillRequirement> {
    const entity = this.mapRequirementToEntity(requirement);
    const saved = await this.requirementRepository.save(entity);
    return this.mapRequirementToDomain(saved);
  }

  async findRequirementsByAssetCategory(tenantId: string, assetCategoryId: string): Promise<AssetCategorySkillRequirement[]> {
    const entities = await this.requirementRepository.find({
      where: { tenantId, assetCategoryId, isDeleted: false },
      relations: ['skill']
    });
    return entities.map(e => this.mapRequirementToDomain(e));
  }

  async findRequirementsBySkill(tenantId: string, skillId: string): Promise<AssetCategorySkillRequirement[]> {
    const entities = await this.requirementRepository.find({
      where: { tenantId, skillId, isDeleted: false }
    });
    return entities.map(e => this.mapRequirementToDomain(e));
  }

  async updateRequirement(tenantId: string, id: string, updates: Partial<Omit<AssetCategorySkillRequirement, 'id' | 'tenantId'>>): Promise<AssetCategorySkillRequirement> {
    await this.requirementRepository.update({ tenantId, id }, updates);
    const updated = await this.requirementRepository.findOne({ where: { tenantId, id } });
    if (!updated) throw new Error('Requirement not found');
    return this.mapRequirementToDomain(updated);
  }

  async deleteRequirement(tenantId: string, id: string): Promise<void> {
    await this.requirementRepository.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  // Helpers
  private mapToDomain(entity: SkillEntity): Skill {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      code: entity.code,
      category: entity.category,
      isActive: entity.isActive
    };
  }

  private mapToEntity(domain: Skill): SkillEntity {
    const entity = new SkillEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.code = domain.code;
    entity.category = domain.category;
    entity.isActive = domain.isActive;
    return entity;
  }

  private mapUserSkillToDomain(entity: UserSkillEntity): UserSkill {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      userId: entity.userId,
      skillId: entity.skillId,
      proficiencyLevel: entity.proficiencyLevel,
      certifiedAt: entity.certifiedAt,
      certExpiresAt: entity.certExpiresAt
    };
  }

  private mapUserSkillToEntity(domain: UserSkill): UserSkillEntity {
    const entity = new UserSkillEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.userId = domain.userId;
    entity.skillId = domain.skillId;
    entity.proficiencyLevel = domain.proficiencyLevel;
    entity.certifiedAt = domain.certifiedAt;
    entity.certExpiresAt = domain.certExpiresAt;
    return entity;
  }

  private mapRequirementToDomain(entity: SkillRequirementEntity): AssetCategorySkillRequirement {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetCategoryId: entity.assetCategoryId,
      skillId: entity.skillId,
      minProficiency: entity.minProficiency,
      isMandatory: entity.isMandatory
    };
  }

  private mapRequirementToEntity(domain: AssetCategorySkillRequirement): SkillRequirementEntity {
    const entity = new SkillRequirementEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetCategoryId = domain.assetCategoryId;
    entity.skillId = domain.skillId;
    entity.minProficiency = domain.minProficiency;
    entity.isMandatory = domain.isMandatory;
    return entity;
  }
}
