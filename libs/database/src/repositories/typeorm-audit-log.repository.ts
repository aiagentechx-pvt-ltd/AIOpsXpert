import { Repository } from 'typeorm';
import { AuditLog, AuditLogRepository } from '@aiopsxpert/domain';
import { AuditLogEntity } from '../entities/compliance.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

export class TypeOrmAuditLogRepository implements AuditLogRepository {
  constructor(private readonly repository: Repository<AuditLogEntity>) {}

  private mapToDomain(entity: AuditLogEntity): AuditLog {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      userId: entity.userId,
      action: entity.action,
      entityType: entity.entityType,
      entityId: entity.entityId,
      changes: entity.changes,
      ipAddress: entity.ipAddress,
      userAgent: entity.userAgent,
      timestamp: entity.timestamp,
      version: entity.version,
      prevHash: entity.prevHash ?? null,
      hash: entity.hash,
    };
  }

  private mapToEntity(domain: AuditLog): AuditLogEntity {
    const entity = new AuditLogEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.userId = domain.userId;
    entity.action = domain.action;
    entity.entityType = domain.entityType;
    entity.entityId = domain.entityId;
    entity.changes = domain.changes;
    entity.ipAddress = domain.ipAddress;
    entity.userAgent = domain.userAgent;
    entity.timestamp = domain.timestamp;
    if (domain.version !== undefined) {
      entity.version = domain.version;
    }
    entity.prevHash = domain.prevHash ?? null;
    entity.hash = domain.hash ?? '';
    return entity;
  }

  async findLatestForChain(tenantId: string, entityType: string, entityId: string): Promise<AuditLog | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({
        where: { tenantId, entityType, entityId },
        order: { timestamp: 'DESC' },
      })
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async save(log: AuditLog): Promise<AuditLog> {
    const entity = this.mapToEntity(log);
    const saved = await inUnitOfWork(this.repository, (repository) => repository.save(entity));
    return this.mapToDomain(saved);
  }

  async findByEntity(tenantId: string, entityType: string, entityId: string): Promise<AuditLog[]> {
    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository.find({
        where: { tenantId, entityType, entityId },
        order: { timestamp: 'DESC' },
      })
    );
    return entities.map(this.mapToDomain);
  }

  async findByUser(tenantId: string, userId: string, from?: Date, to?: Date): Promise<AuditLog[]> {
    const entities = await inUnitOfWork(this.repository, (repository) => {
      const query = repository.createQueryBuilder('log')
        .where('log.tenantId = :tenantId', { tenantId })
        .andWhere('log.userId = :userId', { userId });

      if (from) {
        query.andWhere('log.timestamp >= :from', { from });
      }
      if (to) {
        query.andWhere('log.timestamp <= :to', { to });
      }

      query.orderBy('log.timestamp', 'DESC');

      return query.getMany();
    });
    return entities.map(this.mapToDomain);
  }

  async findByTenantPaginated(tenantId: string, skip: number, take: number, filters?: any): Promise<{ items: AuditLog[], total: number }> {
    const [entities, total] = await inUnitOfWork(this.repository, (repository) => {
      const query = repository.createQueryBuilder('log')
        .where('log.tenantId = :tenantId', { tenantId });

      if (filters?.entityType) {
        query.andWhere('log.entityType = :entityType', { entityType: filters.entityType });
      }
      if (filters?.userId) {
        query.andWhere('log.userId = :userId', { userId: filters.userId });
      }

      query.orderBy('log.timestamp', 'DESC')
        .skip(skip)
        .take(take);

      return query.getManyAndCount();
    });
    return {
      items: entities.map(this.mapToDomain),
      total
    };
  }
}
