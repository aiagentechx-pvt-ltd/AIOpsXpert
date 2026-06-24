import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThanOrEqual } from 'typeorm';
import { DowntimeRecord, DowntimeRepository } from '@aiopsxpert/domain';
import { DowntimeRecordEntity } from '../entities/asset.entity';

@Injectable()
export class TypeOrmDowntimeRepository implements DowntimeRepository {
  constructor(
    @InjectRepository(DowntimeRecordEntity)
    private readonly repository: Repository<DowntimeRecordEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<DowntimeRecord | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByAssetId(tenantId: string, assetId: string): Promise<DowntimeRecord[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isDeleted: false },
      order: { startedAt: 'DESC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findByTenantSince(tenantId: string, fromDate: Date): Promise<DowntimeRecord[]> {
    const entities = await this.repository.find({
      where: { tenantId, startedAt: MoreThanOrEqual(fromDate), isDeleted: false },
      order: { startedAt: 'DESC' },
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findActiveByAssetId(tenantId: string, assetId: string): Promise<DowntimeRecord | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, assetId, endedAt: IsNull(), isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async save(record: DowntimeRecord): Promise<DowntimeRecord> {
    const entity = this.mapToEntity(record);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async getMetrics(tenantId: string, assetId: string, fromDate: Date): Promise<{
    mttrMinutes: number;
    mtbfMinutes: number;
    availabilityPercent: number;
    totalDowntimeMinutes: number;
    failureCount: number;
  }> {
    const records = await this.repository.find({
      where: { 
        tenantId, 
        assetId, 
        startedAt: MoreThanOrEqual(fromDate),
        isDeleted: false 
      }
    });

    const closedRecords = records.filter(r => r.endedAt);
    const failureRecords = closedRecords.filter(r => !r.isPlanned);
    
    const totalDowntime = closedRecords.reduce((acc, r) => acc + (r.durationMinutes || 0), 0);
    const totalRepairTime = failureRecords.reduce((acc, r) => acc + (r.durationMinutes || 0), 0);
    const failureCount = failureRecords.length;

    const totalPeriodMinutes = (new Date().getTime() - fromDate.getTime()) / (1000 * 60);
    const uptimeMinutes = totalPeriodMinutes - totalDowntime;

    return {
      mttrMinutes: failureCount > 0 ? totalRepairTime / failureCount : 0,
      mtbfMinutes: failureCount > 0 ? uptimeMinutes / failureCount : uptimeMinutes,
      availabilityPercent: totalPeriodMinutes > 0 ? (uptimeMinutes / totalPeriodMinutes) * 100 : 100,
      totalDowntimeMinutes: totalDowntime,
      failureCount
    };
  }

  private mapToDomain(entity: DowntimeRecordEntity): DowntimeRecord {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      workOrderId: entity.workOrderId,
      startedAt: entity.startedAt,
      endedAt: entity.endedAt,
      durationMinutes: entity.durationMinutes,
      causeCategory: entity.causeCategory,
      reportedBy: entity.reportedBy,
      reportedAt: entity.reportedAt,
      impactDescription: entity.impactDescription,
      isPlanned: entity.isPlanned
    };
  }

  private mapToEntity(domain: DowntimeRecord): DowntimeRecordEntity {
    const entity = new DowntimeRecordEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.workOrderId = domain.workOrderId;
    entity.startedAt = domain.startedAt;
    entity.endedAt = domain.endedAt;
    entity.durationMinutes = domain.durationMinutes;
    entity.causeCategory = domain.causeCategory;
    entity.reportedBy = domain.reportedBy;
    entity.reportedAt = domain.reportedAt;
    entity.impactDescription = domain.impactDescription;
    entity.isPlanned = domain.isPlanned;
    return entity;
  }
}
