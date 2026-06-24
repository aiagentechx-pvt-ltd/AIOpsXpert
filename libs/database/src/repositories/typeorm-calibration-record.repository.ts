import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CalibrationRecord, CalibrationRecordRepository } from '@aiopsxpert/domain';
import { CalibrationRecordEntity } from '../entities/calibration-record.entity';

@Injectable()
export class TypeOrmCalibrationRecordRepository implements CalibrationRecordRepository {
  constructor(
    @InjectRepository(CalibrationRecordEntity)
    private readonly repository: Repository<CalibrationRecordEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<CalibrationRecord | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByAssetId(tenantId: string, assetId: string): Promise<CalibrationRecord[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isDeleted: false },
      order: { calibratedAt: 'DESC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findByScheduleId(tenantId: string, scheduleId: string): Promise<CalibrationRecord[]> {
    const entities = await this.repository.find({
      where: { tenantId, scheduleId, isDeleted: false },
      order: { calibratedAt: 'DESC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async save(record: CalibrationRecord): Promise<CalibrationRecord> {
    const entity = this.mapToEntity(record);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  private mapToDomain(entity: CalibrationRecordEntity): CalibrationRecord {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      scheduleId: entity.scheduleId,
      workOrderId: entity.workOrderId,
      calibratedBy: entity.calibratedBy,
      calibratedAt: entity.calibratedAt,
      result: entity.result,
      referenceStandard: entity.referenceStandard,
      measuredValue: entity.measuredValue ? Number(entity.measuredValue) : undefined,
      expectedValue: entity.expectedValue ? Number(entity.expectedValue) : undefined,
      tolerance: entity.tolerance ? Number(entity.tolerance) : undefined,
      uncertainty: entity.uncertainty ? Number(entity.uncertainty) : undefined,
      environmentalConditions: entity.environmentalConditions,
      notes: entity.notes,
      certificateId: entity.certificateId
    };
  }

  private mapToEntity(domain: CalibrationRecord): CalibrationRecordEntity {
    const entity = new CalibrationRecordEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.scheduleId = domain.scheduleId;
    entity.workOrderId = domain.workOrderId;
    entity.calibratedBy = domain.calibratedBy;
    entity.calibratedAt = domain.calibratedAt;
    entity.result = domain.result;
    entity.referenceStandard = domain.referenceStandard;
    entity.measuredValue = domain.measuredValue;
    entity.expectedValue = domain.expectedValue;
    entity.tolerance = domain.tolerance;
    entity.uncertainty = domain.uncertainty;
    entity.environmentalConditions = domain.environmentalConditions;
    entity.notes = domain.notes;
    entity.certificateId = domain.certificateId;
    return entity;
  }
}
