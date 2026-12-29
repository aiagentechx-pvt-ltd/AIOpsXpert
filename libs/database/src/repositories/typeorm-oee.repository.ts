import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DateUtils } from 'typeorm/util/DateUtils.js';
import { OeeRecord, OeeRepository } from '@aiopsxpert/domain';
import { OeeRecordEntity } from '../entities/oee-record.entity';

@Injectable()
export class TypeOrmOeeRepository implements OeeRepository {
  constructor(
    @InjectRepository(OeeRecordEntity)
    private readonly repo: Repository<OeeRecordEntity>,
  ) {}

  async save(record: OeeRecord): Promise<OeeRecord> {
    const entity = this.repo.create(record);
    const saved = await this.repo.save(entity);
    return this.mapToDomain(saved);
  }

  async findById(id: string, tenantId: string): Promise<OeeRecord | null> {
    const found = await this.repo.findOne({ where: { id, tenantId } });
    return found ? this.mapToDomain(found) : null;
  }

  async findByAssetAndDate(assetId: string, date: Date, tenantId: string): Promise<OeeRecord | null> {
    const found = await this.repo.findOne({ where: { assetId, date, tenantId } });
    return found ? this.mapToDomain(found) : null;
  }

  async findLatestForAsset(assetId: string, tenantId: string): Promise<OeeRecord | null> {
    const found = await this.repo.findOne({
      where: { assetId, tenantId },
      order: { date: 'DESC' },
    });
    return found ? this.mapToDomain(found) : null;
  }

  async listByAsset(assetId: string, tenantId: string, limit: number = 30): Promise<OeeRecord[]> {
    const records = await this.repo.find({
      where: { assetId, tenantId },
      order: { date: 'DESC' },
      take: limit,
    });
    return records.map((entity) => this.mapToDomain(entity));
  }

  async listBySite(siteId: string, date: Date, tenantId: string): Promise<OeeRecord[]> {
    const records = await this.repo.find({
      where: { siteId, date, tenantId },
    });
    return records.map((entity) => this.mapToDomain(entity));
  }

  async findSummary(tenantId: string, siteId?: string, from?: Date, to?: Date): Promise<OeeRecord[]> {
    const query = this.repo.createQueryBuilder('oee').where('oee.tenantId = :tenantId', { tenantId });

    if (siteId) {
      query.andWhere('oee.siteId = :siteId', { siteId });
    }
    if (from) {
      query.andWhere('oee.date >= :from', { from });
    }
    if (to) {
      query.andWhere('oee.date <= :to', { to });
    }

    query.orderBy('oee.date', 'DESC');

    const entities = await query.getMany();
    return entities.map((entity) => this.mapToDomain(entity));
  }

  private mapToDomain(entity: OeeRecordEntity): OeeRecord {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      siteId: entity.siteId,
      date: startOfStoredDay(entity.date),
      shiftId: entity.shiftId,
      plannedProductionTime: Number(entity.plannedProductionTime),
      actualRunTime: Number(entity.actualRunTime),
      idealCycleTime: Number(entity.idealCycleTime),
      totalPieces: entity.totalPieces,
      goodPieces: entity.goodPieces,
      availability: Number(entity.availability),
      performance: Number(entity.performance),
      quality: Number(entity.quality),
      oee: Number(entity.oee),
    };
  }
}

/**
 * Midnight UTC of the day in the database. After a read, `date` is text. After a save it is still the caller's Date:
 * TypeORM stored its local day, so its own conversion gives the same day.
 *
 * Where the process runs behind UTC, do not pass the result back to `save` or to a filter: its local day is the day before.
 */
function startOfStoredDay(date: string | Date): Date {
  return new Date(`${DateUtils.mixedDateToDateString(date)}T00:00:00.000Z`);
}
