import { Repository } from 'typeorm';
import {
  EntityNotFoundError,
  Incident,
  IncidentRepository,
  IncidentStatus,
} from '@aiopsxpert/domain';
import { IncidentEntity } from '../entities/incident.entity';

function toDomain(entity: IncidentEntity): Incident {
  return {
    id: entity.id,
    tenantId: entity.tenantId,
    title: entity.title,
    description: entity.description,
    status: entity.status,
    priority: entity.priority,
    commanderId: entity.commanderId,
    affectedAssetIds: entity.affectedAssetIds ?? [],
    linkedWorkOrderIds: entity.linkedWorkOrderIds ?? [],
    linkedEscalationRuleId: entity.linkedEscalationRuleId,
    stakeholderIds: entity.stakeholderIds ?? [],
    triggeredAt: entity.triggeredAt,
    acknowledgedAt: entity.acknowledgedAt,
    acknowledgedBy: entity.acknowledgedBy,
    dispatchedAt: entity.dispatchedAt,
    containedAt: entity.containedAt,
    resolvedAt: entity.resolvedAt,
    resolvedBy: entity.resolvedBy,
    resolutionSummary: entity.resolutionSummary,
    reviewedAt: entity.reviewedAt,
    reviewedBy: entity.reviewedBy,
    postIncidentNotes: entity.postIncidentNotes,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}

function toEntity(input: Incident): Partial<IncidentEntity> {
  return {
    id: input.id,
    tenantId: input.tenantId,
    title: input.title,
    description: input.description,
    status: input.status,
    priority: input.priority,
    commanderId: input.commanderId,
    affectedAssetIds: input.affectedAssetIds,
    linkedWorkOrderIds: input.linkedWorkOrderIds,
    linkedEscalationRuleId: input.linkedEscalationRuleId,
    stakeholderIds: input.stakeholderIds,
    triggeredAt: input.triggeredAt,
    acknowledgedAt: input.acknowledgedAt,
    acknowledgedBy: input.acknowledgedBy,
    dispatchedAt: input.dispatchedAt,
    containedAt: input.containedAt,
    resolvedAt: input.resolvedAt,
    resolvedBy: input.resolvedBy,
    resolutionSummary: input.resolutionSummary,
    reviewedAt: input.reviewedAt,
    reviewedBy: input.reviewedBy,
    postIncidentNotes: input.postIncidentNotes,
  };
}

export class TypeOrmIncidentRepository implements IncidentRepository {
  constructor(private readonly repository: Repository<IncidentEntity>) {}

  async save(incident: Incident): Promise<Incident> {
    const entity = this.repository.create(toEntity(incident));
    const saved = await this.repository.save(entity);
    return toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<Incident | null> {
    const entity = await this.repository.findOne({
      where: { id, tenantId, isDeleted: false },
    });
    return entity ? toDomain(entity) : null;
  }

  async findOpenIncidents(tenantId: string): Promise<Incident[]> {
    const entities = await this.repository
      .createQueryBuilder('incident')
      .where('incident.tenant_id = :tenantId', { tenantId })
      .andWhere('incident.is_deleted = false')
      .andWhere('incident.status NOT IN (:...closedStatuses)', {
        closedStatuses: ['resolved', 'reviewed'],
      })
      .orderBy('incident.triggered_at', 'DESC')
      .getMany();

    return entities.map(toDomain);
  }

  async findByStatus(tenantId: string, status: IncidentStatus): Promise<Incident[]> {
    const entities = await this.repository.find({
      where: { tenantId, status, isDeleted: false },
      order: { triggeredAt: 'DESC' },
    });
    return entities.map(toDomain);
  }

  async findByAsset(tenantId: string, assetId: string): Promise<Incident[]> {
    const entities = await this.repository
      .createQueryBuilder('incident')
      .where('incident.tenant_id = :tenantId', { tenantId })
      .andWhere('incident.is_deleted = false')
      .andWhere('incident.affected_asset_ids @> CAST(:assetIds AS jsonb)', {
        assetIds: JSON.stringify([assetId]),
      })
      .orderBy('incident.triggered_at', 'DESC')
      .getMany();

    return entities.map(toDomain);
  }

  async update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<Incident, 'id' | 'tenantId'>>,
  ): Promise<Incident> {
    await this.repository.update({ id, tenantId, isDeleted: false }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) {
      throw new EntityNotFoundError('Incident', id);
    }
    return updated;
  }
}
