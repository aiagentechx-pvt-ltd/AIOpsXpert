import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssignmentRule, AssignmentRuleRepository } from '@aiopsxpert/domain';
import { AssignmentRuleEntity } from '../entities/assignment-rule.entity';
import { updateKeepingIdentity } from './safe-updates';

@Injectable()
export class TypeOrmAssignmentRuleRepository implements AssignmentRuleRepository {
  constructor(
    @InjectRepository(AssignmentRuleEntity)
    private readonly repository: Repository<AssignmentRuleEntity>,
  ) {}

  async create(rule: AssignmentRule): Promise<AssignmentRule> {
    const entity = this.mapToEntity(rule);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<AssignmentRule[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
      order: { priority: 'ASC' },
    });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findActiveByTenant(tenantId: string): Promise<AssignmentRule[]> {
    const entities = await this.repository.find({
      where: { tenantId, isActive: true, isDeleted: false },
      order: { priority: 'ASC' },
    });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<AssignmentRule | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async update(tenantId: string, id: string, updates: Partial<Omit<AssignmentRule, 'id' | 'tenantId'>>): Promise<AssignmentRule> {
    await updateKeepingIdentity(this.repository, { tenantId, id }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Assignment rule not found after update');
    return updated;
  }

  async toggleActive(tenantId: string, id: string, isActive: boolean): Promise<void> {
    await this.repository.update({ tenantId, id }, { isActive });
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repository.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  async reorder(tenantId: string, ruleIds: string[]): Promise<void> {
    // Basic implementation: update priorities sequentially
    // In production, this should be a transaction
    for (let i = 0; i < ruleIds.length; i++) {
      await this.repository.update({ tenantId, id: ruleIds[i] }, { priority: i + 1 });
    }
  }

  private mapToDomain(entity: AssignmentRuleEntity): AssignmentRule {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      priority: entity.priority,
      isActive: entity.isActive,
      conditions: entity.conditions as any,
      strategy: entity.strategy as any,
    };
  }

  private mapToEntity(domain: AssignmentRule): AssignmentRuleEntity {
    const entity = new AssignmentRuleEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.priority = domain.priority;
    entity.isActive = domain.isActive;
    entity.conditions = domain.conditions as any;
    entity.strategy = domain.strategy as any;
    return entity;
  }
}
