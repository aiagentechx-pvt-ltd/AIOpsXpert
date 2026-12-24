import { In, QueryFailedError, Repository } from 'typeorm';
import { BreakdownReason, BreakdownReasonRepository, ValidationError, VersionConflictError } from '@aiopsxpert/domain';
import { BreakdownReasonEntity } from '../entities/breakdown-reason.entity';

const FIRST_VERSION = 1;
/** Unique index on (tenant_id, lower(name)), created by the AddBreakdownReasons migration. */
const UNIQUE_NAME_INDEX = 'UQ_breakdown_reason_tenant_name';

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
   *
   * The rules engine checks the name and the version against the list it loaded. When another request
   * changed the list since then, the write is refused here with the same errors the engine throws.
   */
  async save(reason: BreakdownReason): Promise<BreakdownReason> {
    try {
      await this.write(reason);
    } catch (error) {
      if (isNameTaken(error)) throw await this.nameTakenError(reason);
      throw error;
    }
    return reason;
  }

  private async write(reason: BreakdownReason): Promise<void> {
    if (reason.version === FIRST_VERSION) {
      await this.repository.insert(this.mapToEntity(reason));
      return;
    }

    const previousVersion = reason.version - 1;
    const result = await this.repository.update(
      { id: reason.id, tenantId: reason.tenantId, version: previousVersion },
      { name: reason.name, isActive: reason.isActive, version: reason.version }
    );
    if (result.affected !== 1) throw await this.missedRevisionError(reason, previousVersion);
  }

  private async missedRevisionError(reason: BreakdownReason, previousVersion: number): Promise<Error> {
    const stored = await this.findById(reason.tenantId, reason.id);
    if (stored) {
      return new VersionConflictError('BreakdownReason', reason.id, previousVersion, stored.version);
    }
    return new Error(
      `Breakdown reason ${reason.id} was not saved: tenant ${reason.tenantId} has no copy at version ${previousVersion}`
    );
  }

  /**
   * Says the same as `assertNameUnused` in `libs/workflow/src/breakdown-reason.rules.ts`, which this library may not
   * import, so a user reads one message whether the name was taken before or during the request. Keep the two alike.
   */
  private async nameTakenError(reason: BreakdownReason): Promise<ValidationError> {
    const reasons = await this.listByTenant(reason.tenantId);
    const holder = reasons.find((other) => other.name.toLowerCase() === reason.name.toLowerCase());
    // The holder may have been renamed since the write was refused; the requested name is then all there is to show.
    const takenName = holder?.name ?? reason.name;
    return new ValidationError(`Breakdown reason name "${reason.name}" is already used by "${takenName}"`);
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

function isNameTaken(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    'constraint' in error.driverError &&
    error.driverError.constraint === UNIQUE_NAME_INDEX
  );
}
