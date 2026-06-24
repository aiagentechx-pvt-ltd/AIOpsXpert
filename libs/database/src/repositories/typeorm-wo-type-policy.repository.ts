import { Repository } from 'typeorm';
import { WorkOrderType, WorkOrderTypePolicy, WoTypePolicyRepository } from '@aiopsxpert/domain';
import { WoTypePolicyEntity } from '../entities/wo-type-policy.entity';

export class TypeOrmWoTypePolicyRepository implements WoTypePolicyRepository {
  constructor(
    private readonly repository: Repository<WoTypePolicyEntity>
  ) {}

  async findByTenantAndType(tenantId: string, type: WorkOrderType): Promise<WorkOrderTypePolicy | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, workOrderType: type, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findAllByTenant(tenantId: string): Promise<WorkOrderTypePolicy[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async upsert(policy: WorkOrderTypePolicy): Promise<WorkOrderTypePolicy> {
    const entity = this.mapToEntity(policy);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repository.update(
      { id, tenantId },
      { isDeleted: true, deletedAt: new Date() }
    );
  }

  private mapToDomain(entity: WoTypePolicyEntity): WorkOrderTypePolicy {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      workOrderType: entity.workOrderType,
      allowDraftStatus: entity.allowDraftStatus,
      requiresApproval: entity.requiresApproval,
      allowSelfAccept: entity.allowSelfAccept,
      slaUrgencyMultiplier: entity.slaUrgencyMultiplier,
      autoEscalate: entity.autoEscalate,
      autoCloseDowntime: entity.autoCloseDowntime,
      requiresCompletionPhoto: entity.requiresCompletionPhoto,
      requiresBreakdownReason: entity.requiresBreakdownReason,
      isActive: entity.isActive
    };
  }

  private mapToEntity(domain: WorkOrderTypePolicy): WoTypePolicyEntity {
    const entity = new WoTypePolicyEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.workOrderType = domain.workOrderType;
    entity.allowDraftStatus = domain.allowDraftStatus;
    entity.requiresApproval = domain.requiresApproval;
    entity.allowSelfAccept = domain.allowSelfAccept;
    entity.slaUrgencyMultiplier = domain.slaUrgencyMultiplier;
    entity.autoEscalate = domain.autoEscalate;
    entity.autoCloseDowntime = domain.autoCloseDowntime;
    entity.requiresCompletionPhoto = domain.requiresCompletionPhoto;
    entity.requiresBreakdownReason = domain.requiresBreakdownReason;
    entity.isActive = domain.isActive;
    return entity;
  }
}
