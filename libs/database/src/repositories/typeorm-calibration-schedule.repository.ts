import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository, LessThanOrEqual, LessThan } from 'typeorm';
import { CalibrationSchedule, CalibrationScheduleRepository, ValidationError } from '@aiopsxpert/domain';
import { CalibrationScheduleEntity } from '../entities/calibration-schedule.entity';

/** Unique on (tenant_id, asset_id, standard_reference), deleted schedules included (#433). See the AddCalibrationTables migration. */
const UNIQUE_STANDARD_CONSTRAINT = 'UQ_calibration_schedule_tenant_asset_standard';

@Injectable()
export class TypeOrmCalibrationScheduleRepository implements CalibrationScheduleRepository {
  constructor(
    @InjectRepository(CalibrationScheduleEntity)
    private readonly repository: Repository<CalibrationScheduleEntity>,
  ) {}

  async findById(tenantId: string, id: string): Promise<CalibrationSchedule | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByAssetId(tenantId: string, assetId: string): Promise<CalibrationSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isDeleted: false },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findAllActive(tenantId: string): Promise<CalibrationSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, isActive: true, isDeleted: false },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findDue(tenantId: string, now: Date): Promise<CalibrationSchedule[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        isActive: true,
        isDeleted: false,
        nextDueDate: LessThanOrEqual(now),
      },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async findOverdue(tenantId: string, now: Date): Promise<CalibrationSchedule[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        isActive: true,
        isDeleted: false,
        nextDueDate: LessThan(now),
      },
    });
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async save(schedule: CalibrationSchedule): Promise<CalibrationSchedule> {
    try {
      const saved = await this.repository.save(this.mapToEntity(schedule));
      return this.mapToDomain(saved);
    } catch (error) {
      if (!isStandardTaken(error)) throw error;
      throw new ValidationError(
        `This asset already has a calibration schedule for the standard "${schedule.standardReference}".`,
      );
    }
  }

  async markWorkOrderCreated(tenantId: string, id: string, dueDate: Date): Promise<void> {
    await this.repository.update({ tenantId, id }, { lastWorkOrderDueDate: dueDate });
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repository.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  private mapToDomain(entity: CalibrationScheduleEntity): CalibrationSchedule {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      componentId: entity.componentId,
      intervalType: entity.intervalType,
      intervalValue: entity.intervalValue,
      lastCalibrationDate: entity.lastCalibrationDate,
      nextDueDate: entity.nextDueDate,
      lastWorkOrderDueDate: entity.lastWorkOrderDueDate,
      standardReference: entity.standardReference,
      autoCreateWorkOrder: entity.autoCreateWorkOrder,
      responsibleRole: entity.responsibleRole,
      tolerance: entity.tolerance,
      isActive: entity.isActive,
      version: entity.version,
    };
  }

  /**
   * Leaves out `lastWorkOrderDueDate`, so that TypeORM keeps the stored date. A schedule that was read before
   * the daily run and is saved after it would bring the old date back, and with it a second work order.
   */
  private mapToEntity(domain: CalibrationSchedule): CalibrationScheduleEntity {
    const entity = new CalibrationScheduleEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.componentId = domain.componentId;
    entity.intervalType = domain.intervalType;
    entity.intervalValue = domain.intervalValue;
    entity.lastCalibrationDate = domain.lastCalibrationDate;
    entity.nextDueDate = domain.nextDueDate;
    entity.standardReference = domain.standardReference;
    entity.autoCreateWorkOrder = domain.autoCreateWorkOrder;
    entity.responsibleRole = domain.responsibleRole;
    entity.tolerance = domain.tolerance;
    entity.isActive = domain.isActive;
    return entity;
  }
}

function isStandardTaken(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    'constraint' in error.driverError &&
    error.driverError.constraint === UNIQUE_STANDARD_CONSTRAINT
  );
}
