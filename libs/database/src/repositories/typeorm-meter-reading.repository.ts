import { Repository } from 'typeorm';
import { MeterReadingRepository, MeterReading, IntervalType } from '@aiopsxpert/domain';
import { MeterReadingEntity } from '../entities/meter-reading.entity';

export class TypeOrmMeterReadingRepository implements MeterReadingRepository {
  constructor(
    private readonly repository: Repository<MeterReadingEntity>
  ) {}

  async save(reading: MeterReading): Promise<MeterReading> {
    const entity = this.repository.create(reading);
    const saved = await this.repository.save(entity);
    return saved;
  }

  async findLatestForAsset(tenantId: string, assetId: string, meterType: IntervalType): Promise<MeterReading | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, assetId, meterType, isDeleted: false },
      order: { readingDate: 'DESC' }
    });
    return entity || null;
  }

  async findHistory(tenantId: string, assetId: string, from: Date, to: Date): Promise<MeterReading[]> {
    const entities = await this.repository.createQueryBuilder('reading')
      .where('reading.tenantId = :tenantId', { tenantId })
      .andWhere('reading.assetId = :assetId', { assetId })
      .andWhere('reading.readingDate >= :from', { from })
      .andWhere('reading.readingDate <= :to', { to })
      .andWhere('reading.isDeleted = false')
      .orderBy('reading.readingDate', 'ASC')
      .getMany();
    return entities;
  }
}
