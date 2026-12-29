import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AutomationRule, AutomationRuleRepository, AutomationTriggerEvent } from '@aiopsxpert/domain';
import { AutomationRuleEntity } from '../entities/automation-rule.entity';
import { updateKeepingIdentity } from './safe-updates';

@Injectable()
export class TypeOrmAutomationRuleRepository implements AutomationRuleRepository {
  constructor(
    @InjectRepository(AutomationRuleEntity)
    private readonly repository: Repository<AutomationRuleEntity>,
  ) {}

  private mapToDomain(entity: AutomationRuleEntity): AutomationRule {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      isActive: entity.isActive,
      triggerEvent: entity.triggerEvent,
      conditions: entity.conditions as any,
      actions: entity.actions as any,
      createdBy: entity.createdBy || '',
      createdAt: entity.createdAt,
      executionCount: entity.executionCount,
      lastExecutedAt: entity.lastExecutedAt,
    };
  }

  async create(rule: AutomationRule): Promise<AutomationRule> {
    const entity = this.repository.create(rule as any) as unknown as AutomationRuleEntity;
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<AutomationRule[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findByTriggerEvent(tenantId: string, event: AutomationTriggerEvent): Promise<AutomationRule[]> {
    const entities = await this.repository.find({ where: { tenantId, triggerEvent: event, isActive: true } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<AutomationRule | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async update(tenantId: string, id: string, updates: any): Promise<AutomationRule> {
    await updateKeepingIdentity(this.repository, { id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('AutomationRule not found');
    return updated;
  }

  async toggleActive(tenantId: string, id: string, isActive: boolean): Promise<void> {
    await this.repository.update({ id, tenantId }, { isActive });
  }

  async incrementExecutionCount(tenantId: string, id: string): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .update(AutomationRuleEntity)
      .set({ executionCount: () => 'execution_count + 1', lastExecutedAt: new Date() })
      .where('id = :id AND tenant_id = :tenantId', { id, tenantId })
      .execute();
  }

  async countActiveByTenant(tenantId: string): Promise<number> {
    return this.repository.count({ where: { tenantId, isActive: true } });
  }
}
