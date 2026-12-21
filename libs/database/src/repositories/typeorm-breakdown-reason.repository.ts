import { In, Repository } from 'typeorm';
import { BreakdownReason, BreakdownReasonRepository } from '@aiopsxpert/domain';
import { BreakdownReasonEntity } from '../entities/breakdown-reason.entity';

const FIRST_VERSION = 1;

export class TypeOrmBreakdownReasonRepository implements BreakdownReasonRepository {
  constructor(
    private readonly repository: Repository<BreakdownReasonEntity>
  ) {}

  async listByTenant(tenantId: string): Promise<BreakdownReason[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
      order: { name: 'ASC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async listActiveByTenant(tenantId: string): Promise<BreakdownReason[]> {
    const entities = await this.repository.find({
      where: { tenantId, isActive: true, isDeleted: false },
      order: { name: 'ASC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findById(tenantId: string, id: string): Promise<BreakdownReason | null> {
    const entity = await this.repository.findOne({
      where: { id, tenantId, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByIds(tenantId: string, ids: string[]): Promise<BreakdownReason[]> {
    if (ids.length === 0) return [];
    const entities = await this.repository.find({
      where: { id: In(ids), tenantId, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  /**
   * Stores a new reason (version 1) or a revision whose version the rules engine has already
   * moved on by one. A revision only lands on the same tenant's row at the previous version, so a
   * stale or cross-tenant write fails instead of overwriting; a new reason reusing an existing id
   * fails on the primary key.
   */
  async save(reason: BreakdownReason): Promise<BreakdownReason> {
    if (reason.version === FIRST_VERSION) {
      await this.repository.insert(this.mapToEntity(reason));
      return reason;
    }

    const previousVersion = reason.version - 1;
    const result = await this.repository.update(
      { id: reason.id, tenantId: reason.tenantId, version: previousVersion },
      { name: reason.name, isActive: reason.isActive, version: reason.version }
    );
    if (result.affected !== 1) {
      throw new Error(
        `Breakdown reason ${reason.id} was not saved: tenant ${reason.tenantId} has no copy at version ${previousVersion}`
      );
    }
    return reason;
  }

  private mapToDomain(entity: BreakdownReasonEntity): BreakdownReason {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      isActive: entity.isActive,
      version: entity.version
    };
  }

  private mapToEntity(domain: BreakdownReason): BreakdownReasonEntity {
    const entity = new BreakdownReasonEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.isActive = domain.isActive;
    entity.version = domain.version;
    return entity;
  }
}
