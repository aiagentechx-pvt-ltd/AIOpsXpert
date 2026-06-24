import { Repository } from 'typeorm';
import { PartsIndentRepository, PartsIndent, PartsIndentStatus } from '@aiopsxpert/domain';
import { PartsIndentEntity } from '../entities/parts-indent.entity';

export class TypeOrmPartsIndentRepository implements PartsIndentRepository {
  constructor(
    private readonly repo: Repository<PartsIndentEntity>
  ) {}

  async findByTenant(tenantId: string): Promise<PartsIndent[]> {
    const entities = await this.repo.find({
      where: { tenantId, isDeleted: false },
      order: { requestedAt: 'DESC' }
    });
    return entities.map(e => this.toDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<PartsIndent | null> {
    const entity = await this.repo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByWorkOrder(tenantId: string, workOrderId: string): Promise<PartsIndent[]> {
    const entities = await this.repo.find({
      where: { tenantId, workOrderId, isDeleted: false },
      order: { requestedAt: 'DESC' }
    });
    return entities.map(e => this.toDomain(e));
  }

  async findByRequestedBy(tenantId: string, userId: string): Promise<PartsIndent[]> {
    const entities = await this.repo.find({
      where: { tenantId, requestedBy: userId, isDeleted: false },
      order: { requestedAt: 'DESC' }
    });
    return entities.map(e => this.toDomain(e));
  }

  async findPendingByTenant(tenantId: string): Promise<PartsIndent[]> {
    const entities = await this.repo.find({
      where: { tenantId, status: PartsIndentStatus.Pending, isDeleted: false },
      order: { requestedAt: 'ASC' }
    });
    return entities.map(e => this.toDomain(e));
  }

  async save(indent: PartsIndent): Promise<PartsIndent> {
    const entity = this.toEntity(indent);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(entity: PartsIndentEntity): PartsIndent {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      workOrderId: entity.workOrderId,
      taskId: entity.taskId,
      requestedBy: entity.requestedBy,
      requestedAt: entity.requestedAt,
      items: entity.items || [],
      status: entity.status as PartsIndentStatus,
      approvedBy: entity.approvedBy,
      approvedAt: entity.approvedAt,
      issuedBy: entity.issuedBy,
      issuedAt: entity.issuedAt,
      rejectedReason: entity.rejectedReason,
      notes: entity.notes,
    };
  }

  private toEntity(domain: PartsIndent): PartsIndentEntity {
    const entity = new PartsIndentEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.workOrderId = domain.workOrderId;
    entity.taskId = domain.taskId;
    entity.requestedBy = domain.requestedBy;
    entity.requestedAt = domain.requestedAt;
    entity.items = domain.items;
    entity.status = domain.status;
    entity.approvedBy = domain.approvedBy;
    entity.approvedAt = domain.approvedAt;
    entity.issuedBy = domain.issuedBy;
    entity.issuedAt = domain.issuedAt;
    entity.rejectedReason = domain.rejectedReason;
    entity.notes = domain.notes;
    return entity;
  }
}
