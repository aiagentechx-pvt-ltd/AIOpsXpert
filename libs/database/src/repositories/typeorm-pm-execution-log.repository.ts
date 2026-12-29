import { LessThanOrEqual, Repository, Between } from 'typeorm';
import { PmExecutionLog, PmExecutionLogRepository } from '@aiopsxpert/domain';
import { PmExecutionLogEntity } from '../entities/pm-execution-log.entity';

export class TypeOrmPmExecutionLogRepository implements PmExecutionLogRepository {
  constructor(private readonly repository: Repository<PmExecutionLogEntity>) {}

  async save(log: PmExecutionLog): Promise<PmExecutionLog> {
    const entity = this.mapToEntity(log);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByIdempotencyKey(tenantId: string, key: string): Promise<PmExecutionLog | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, idempotencyKey: key },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByScheduleId(tenantId: string, scheduleId: string, limit?: number): Promise<PmExecutionLog[]> {
    const entities = await this.repository.find({
      where: { tenantId, scheduleId },
      order: { executionDate: 'DESC' },
      take: limit,
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findInDateRange(tenantId: string, from: Date, to: Date): Promise<PmExecutionLog[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        executionDate: Between(from, to),
      },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findMissedExecutions(tenantId: string, since: Date): Promise<PmExecutionLog[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        scheduledDate: LessThanOrEqual(new Date()),
        createdAt: LessThanOrEqual(since),
      },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  private mapToDomain(entity: PmExecutionLogEntity): PmExecutionLog {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      scheduleId: entity.scheduleId,
      workOrderId: entity.workOrderId,
      executionDate: entity.executionDate,
      scheduledDate: entity.scheduledDate,
      idempotencyKey: entity.idempotencyKey,
      status: entity.status,
      skipReason: entity.skipReason,
      failureReason: entity.failureReason,
      generatedBy: entity.generatedBy,
      // Null when it was not stored, whatever the entity's type says. Number(null) would make it 0.
      meterValueAtExecution:
        entity.meterValueAtExecution == null ? entity.meterValueAtExecution : Number(entity.meterValueAtExecution),
      createdAt: entity.createdAt,
    };
  }

  private mapToEntity(domain: PmExecutionLog): Partial<PmExecutionLogEntity> {
    return {
      id: domain.id,
      tenantId: domain.tenantId,
      scheduleId: domain.scheduleId,
      workOrderId: domain.workOrderId,
      executionDate: domain.executionDate,
      scheduledDate: domain.scheduledDate,
      idempotencyKey: domain.idempotencyKey,
      status: domain.status,
      skipReason: domain.skipReason,
      failureReason: domain.failureReason,
      generatedBy: domain.generatedBy,
      meterValueAtExecution: domain.meterValueAtExecution,
    };
  }
}
