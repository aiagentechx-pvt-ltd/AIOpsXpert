import { LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { ShutdownWindow, ShutdownWindowRepository } from '@aiopsxpert/domain';
import { ShutdownWindowEntity } from '../entities/shutdown-window.entity';

export class TypeOrmShutdownWindowRepository implements ShutdownWindowRepository {
  constructor(
    private readonly repository: Repository<ShutdownWindowEntity>
  ) {}

  async findActiveBySite(tenantId: string, siteId: string, date: Date): Promise<ShutdownWindow[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        siteId,
        startDate: LessThanOrEqual(date),
        endDate: MoreThanOrEqual(date),
        isDeleted: false
      }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findAll(tenantId: string): Promise<ShutdownWindow[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async save(window: ShutdownWindow): Promise<ShutdownWindow> {
    const entity = this.mapToEntity(window);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repository.update(
      { tenantId, id },
      { isDeleted: true, deletedAt: new Date() }
    );
  }

  private mapToDomain(entity: ShutdownWindowEntity): ShutdownWindow {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      siteId: entity.siteId,
      name: entity.name,
      startDate: entity.startDate,
      endDate: entity.endDate,
      reason: entity.reason,
      isRecurring: entity.isRecurring,
      recurrenceRule: entity.recurrenceRule,
    };
  }

  private mapToEntity(domain: ShutdownWindow): Partial<ShutdownWindowEntity> {
    return {
      id: domain.id,
      tenantId: domain.tenantId,
      siteId: domain.siteId,
      name: domain.name,
      startDate: domain.startDate,
      endDate: domain.endDate,
      reason: domain.reason,
      isRecurring: domain.isRecurring,
      recurrenceRule: domain.recurrenceRule,
    };
  }
}
