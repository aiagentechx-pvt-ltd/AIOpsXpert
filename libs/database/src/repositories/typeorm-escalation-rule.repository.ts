import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EscalationRule, EscalationRuleRepository } from '@aiopsxpert/domain';
import { EscalationRuleEntity } from '../entities/escalation-rule.entity';
import { updateKeepingIdentity } from './safe-updates';

@Injectable()
export class TypeOrmEscalationRuleRepository implements EscalationRuleRepository {
  constructor(
    @InjectRepository(EscalationRuleEntity)
    private readonly repository: Repository<EscalationRuleEntity>,
  ) {}

  private mapToDomain(entity: EscalationRuleEntity): EscalationRule {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      triggerCondition: entity.triggerCondition,
      delayMinutes: entity.delayMinutes,
      priority: entity.priority,
      escalationAction: entity.escalationAction,
      notifyUserIds: entity.notifyUserIds,
      isActive: entity.isActive,
    };
  }

  async create(rule: EscalationRule): Promise<EscalationRule> {
    const entity = this.repository.create(rule);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<EscalationRule[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findActive(tenantId: string): Promise<EscalationRule[]> {
    const entities = await this.repository.find({ where: { tenantId, isActive: true } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<EscalationRule | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async update(tenantId: string, id: string, updates: Partial<Omit<EscalationRule, 'id' | 'tenantId'>>): Promise<EscalationRule> {
    await updateKeepingIdentity(this.repository, { id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('EscalationRule not found');
    return updated;
  }

  async toggleActive(tenantId: string, id: string, isActive: boolean): Promise<void> {
    await this.repository.update({ id, tenantId }, { isActive });
  }
}
