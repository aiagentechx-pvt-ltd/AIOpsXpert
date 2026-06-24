import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TravelLog, TravelLogRepository } from '@aiopsxpert/domain';
import { TravelLogEntity } from '../entities/travel-log.entity';

@Injectable()
export class TypeOrmTravelLogRepository implements TravelLogRepository {
  constructor(
    @InjectRepository(TravelLogEntity)
    private readonly repository: Repository<TravelLogEntity>
  ) {}

  private mapToDomain(entity: TravelLogEntity): TravelLog {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      userId: entity.userId,
      workOrderId: entity.workOrderId,
      startCoords: entity.startCoords,
      endCoords: entity.endCoords,
      distanceKm: entity.distanceKm ? Number(entity.distanceKm) : undefined,
      startedAt: entity.startedAt,
      arrivedAt: entity.arrivedAt,
      isGeofenceVerified: entity.isGeofenceVerified,
    };
  }

  private mapToEntity(domain: TravelLog): TravelLogEntity {
    const entity = new TravelLogEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.userId = domain.userId;
    entity.workOrderId = domain.workOrderId;
    entity.startCoords = domain.startCoords;
    entity.endCoords = domain.endCoords;
    entity.distanceKm = domain.distanceKm;
    entity.startedAt = domain.startedAt;
    entity.arrivedAt = domain.arrivedAt;
    entity.isGeofenceVerified = domain.isGeofenceVerified;
    return entity;
  }

  async save(log: TravelLog): Promise<TravelLog> {
    const entity = this.mapToEntity(log);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByWorkOrder(tenantId: string, workOrderId: string): Promise<TravelLog[]> {
    const entities = await this.repository.find({
      where: { tenantId, workOrderId },
      order: { arrivedAt: 'DESC' },
    });
    return entities.map(this.mapToDomain);
  }

  async findByUser(tenantId: string, userId: string, from?: Date, to?: Date): Promise<TravelLog[]> {
    const query = this.repository.createQueryBuilder('log')
      .where('log.tenantId = :tenantId', { tenantId })
      .andWhere('log.userId = :userId', { userId });

    if (from) {
      query.andWhere('log.arrivedAt >= :from', { from });
    }
    if (to) {
      query.andWhere('log.arrivedAt <= :to', { to });
    }

    query.orderBy('log.arrivedAt', 'DESC');

    const entities = await query.getMany();
    return entities.map(this.mapToDomain);
  }
}
