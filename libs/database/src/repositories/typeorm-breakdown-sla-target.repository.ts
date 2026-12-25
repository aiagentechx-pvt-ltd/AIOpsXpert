import { QueryFailedError, Repository } from 'typeorm';
import { BreakdownSlaTarget, BreakdownSlaTargetRepository, VersionConflictError } from '@aiopsxpert/domain';
import { BreakdownSlaTargetEntity } from '../entities/breakdown-sla-target.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

const FIRST_VERSION = 1;
/** The version a user has seen of a target that did not exist yet. */
const NO_TARGET_VERSION = 0;
/** Unique constraint on (tenant_id, priority), created by the AddBreakdownSlaTargets migration. */
const UNIQUE_PRIORITY_CONSTRAINT = 'UQ_breakdown_sla_target_tenant_priority';

export class TypeOrmBreakdownSlaTargetRepository implements BreakdownSlaTargetRepository {
  constructor(
    private readonly repository: Repository<BreakdownSlaTargetEntity>
  ) {}

  async listByTenant(tenantId: string): Promise<BreakdownSlaTarget[]> {
    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository.find({ where: { tenantId, isDeleted: false } })
    );
    return entities.map(entity => this.mapToDomain(entity));
  }

  /**
   * Stores new targets (version 1) and revisions whose version the rules engine has already moved on
   * by one, in one transaction. Pass only new and changed targets: an unchanged one is refused, at
   * version 1 as a duplicate and later as a stale revision. A revision only lands on the same tenant's
   * row at the previous version, so a stale or cross-tenant write fails and nothing is saved.
   *
   * The rules engine checks a new target against the targets it loaded. When another request saved the
   * first target of that priority since then, the save is refused here with the same error the engine throws.
   */
  async saveAll(targets: BreakdownSlaTarget[]): Promise<BreakdownSlaTarget[]> {
    // One fixed order for every caller: two saves that lock the same rows in opposite orders would deadlock.
    const inPriorityOrder = [...targets].sort((a, b) => a.priority.localeCompare(b.priority));

    // One call, so that inside a unit of work the read that names a conflict sees that transaction too.
    await inUnitOfWork(this.repository, (repository) => this.writeOrNameConflict(inPriorityOrder, repository));
    return targets;
  }

  private async writeOrNameConflict(
    targets: BreakdownSlaTarget[],
    repository: Repository<BreakdownSlaTargetEntity>
  ): Promise<void> {
    try {
      await this.writeInTransaction(targets, repository);
    } catch (error) {
      if (!isPriorityTaken(error)) throw error;
      const conflict = await this.priorityTakenError(targets, repository);
      throw conflict ?? error;
    }
  }

  /** Inside a unit of work this is a savepoint in its transaction. */
  private async writeInTransaction(
    targets: BreakdownSlaTarget[],
    repository: Repository<BreakdownSlaTargetEntity>
  ): Promise<void> {
    await repository.manager.transaction(async (manager) => {
      const transactionRepository = manager.getRepository(BreakdownSlaTargetEntity);
      // One write per target is fine here: a tenant has at most one target for each of the four priorities.
      for (const target of targets) {
        await this.write(target, transactionRepository);
      }
    });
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

  /**
   * Says the same as `reviseBreakdownSlaTargets` in `libs/workflow/src/breakdown-sla.rules.ts`, which this library
   * may not import. Keep the two alike. Call this after the rollback: PostgreSQL refuses to read in a failed transaction.
   * When several new targets clash, it names one of them. Returns null when none is stored any more, so there is no
   * version to name.
   */
  private async priorityTakenError(
    targets: BreakdownSlaTarget[],
    repository: Repository<BreakdownSlaTargetEntity>
  ): Promise<VersionConflictError | null> {
    const newTargets = targets.filter((target) => target.version === FIRST_VERSION);
    const holder = await repository.findOne({
      where: newTargets.map(({ tenantId, priority }) => ({ tenantId, priority, isDeleted: false }))
    });
    if (!holder) return null;
    return new VersionConflictError('BreakdownSlaTarget', holder.priority, NO_TARGET_VERSION, holder.version);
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

function isPriorityTaken(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    'constraint' in error.driverError &&
    error.driverError.constraint === UNIQUE_PRIORITY_CONSTRAINT
  );
}
