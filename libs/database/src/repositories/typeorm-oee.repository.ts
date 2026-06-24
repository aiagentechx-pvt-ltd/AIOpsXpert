import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OeeRecord, OeeRepository } from '@aiopsxpert/domain';
import { OeeRecordEntity } from '../entities/oee-record.entity';

@Injectable()
export class TypeOrmOeeRepository implements OeeRepository {
  constructor(
    @InjectRepository(OeeRecordEntity)
    private readonly repo: Repository<OeeRecordEntity>,
  ) {}

  async save(record: OeeRecord): Promise<OeeRecord> {
    const entity = this.repo.create(record as any);
    const saved = await this.repo.save(entity);
    return saved as any;
  }

  async findById(id: string, tenantId: string): Promise<OeeRecord | null> {
    const found = await this.repo.findOne({ where: { id, tenantId } });
    return (found as any) || null;
  }

  async findByAssetAndDate(assetId: string, date: Date, tenantId: string): Promise<OeeRecord | null> {
    const found = await this.repo.findOne({ where: { assetId, date, tenantId } });
    return (found as any) || null;
  }

  async findLatestForAsset(assetId: string, tenantId: string): Promise<OeeRecord | null> {
    const found = await this.repo.findOne({
      where: { assetId, tenantId },
      order: { date: 'DESC' },
    });
    return (found as any) || null;
  }

  async listByAsset(assetId: string, tenantId: string, limit: number = 30): Promise<OeeRecord[]> {
    const records = await this.repo.find({
      where: { assetId, tenantId },
      order: { date: 'DESC' },
      take: limit,
    });
    return records as any[];
  }

  async listBySite(siteId: string, date: Date, tenantId: string): Promise<OeeRecord[]> {
    const records = await this.repo.find({
      where: { siteId, date, tenantId },
    });
    return records as any[];
  }

  async findSummary(tenantId: string, siteId?: string, from?: Date, to?: Date): Promise<OeeRecord[]> {
    const query = this.repo.createQueryBuilder('oee')
      .where('oee.tenantId = :tenantId', { tenantId });
      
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
    return entities as any[];
  }
}
