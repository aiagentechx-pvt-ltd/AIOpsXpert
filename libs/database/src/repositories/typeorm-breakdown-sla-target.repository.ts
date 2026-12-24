import { Repository } from 'typeorm';
import { BreakdownSlaTarget, BreakdownSlaTargetRepository, VersionConflictError } from '@aiopsxpert/domain';
import { BreakdownSlaTargetEntity } from '../entities/breakdown-sla-target.entity';

const FIRST_VERSION = 1;

export class TypeOrmBreakdownSlaTargetRepository implements BreakdownSlaTargetRepository {
  constructor(
    private readonly repository: Repository<BreakdownSlaTargetEntity>
  ) {}

  async listByTenant(tenantId: string): Promise<BreakdownSlaTarget[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  /**
   * Stores new targets (version 1) and revisions whose version the rules engine has already moved on
   * by one, in one transaction. Pass only new and changed targets: an unchanged one is refused, at
   * version 1 as a duplicate and later as a stale revision. A revision only lands on the same tenant's
   * row at the previous version, so a stale or cross-tenant write fails and nothing is saved.
   */
  async saveAll(targets: BreakdownSlaTarget[]): Promise<BreakdownSlaTarget[]> {
    // One fixed order for every caller: two saves that lock the same rows in opposite orders would deadlock.
    const inPriorityOrder = [...targets].sort((a, b) => a.priority.localeCompare(b.priority));

    await this.repository.manager.transaction(async (manager) => {
      const transactionRepository = manager.getRepository(BreakdownSlaTargetEntity);
      // One write per target is fine here: a tenant has at most one target for each of the four priorities.
      for (const target of inPriorityOrder) {
        await this.write(target, transactionRepository);
      }
    });
    return targets;
  }

  private async write(target: BreakdownSlaTarget, repository: Repository<BreakdownSlaTargetEntity>): Promise<void> {
    if (target.version === FIRST_VERSION) {
      await repository.insert(this.mapToEntity(target));
      return;
    }

    const previousVersion = target.version - 1;
    const result = await repository.update(
      { id: target.id, tenantId: target.tenantId, version: previousVersion },
      { responseMinutes: target.responseMinutes, repairMinutes: target.repairMinutes, version: target.version }
    );
    if (result.affected !== 1) throw await this.missedRevisionError(target, previousVersion, repository);
  }

  private async missedRevisionError(
    target: BreakdownSlaTarget,
    previousVersion: number,
    repository: Repository<BreakdownSlaTargetEntity>
  ): Promise<Error> {
    const stored = await repository.findOne({
      where: { id: target.id, tenantId: target.tenantId, isDeleted: false }
    });
    if (stored) {
      return new VersionConflictError('BreakdownSlaTarget', target.id, previousVersion, stored.version);
    }
    return new Error(
      `Breakdown SLA target ${target.id} was not saved: tenant ${target.tenantId} has no copy at version ${previousVersion}`
    );
  }

  private mapToDomain(entity: BreakdownSlaTargetEntity): BreakdownSlaTarget {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      priority: entity.priority,
      responseMinutes: entity.responseMinutes,
      repairMinutes: entity.repairMinutes,
      version: entity.version
    };
  }

  private mapToEntity(domain: BreakdownSlaTarget): BreakdownSlaTargetEntity {
    const entity = new BreakdownSlaTargetEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.priority = domain.priority;
    entity.responseMinutes = domain.responseMinutes;
    entity.repairMinutes = domain.repairMinutes;
    entity.version = domain.version;
    return entity;
  }
}
