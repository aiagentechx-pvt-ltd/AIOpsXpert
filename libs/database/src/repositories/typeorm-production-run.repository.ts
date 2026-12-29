import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { ProductionRun, ProductionRunRepository } from '@aiopsxpert/domain';
import { ProductionRunEntity } from '../entities/production-run.entity';

@Injectable()
export class TypeOrmProductionRunRepository implements ProductionRunRepository {
  constructor(
    @InjectRepository(ProductionRunEntity)
    private readonly repo: Repository<ProductionRunEntity>,
  ) {}

  async save(run: ProductionRun): Promise<ProductionRun> {
    const entity = this.repo.create(run);
    const saved = await this.repo.save(entity);
    return this.mapToDomain(saved);
  }

  async findById(id: string, tenantId: string): Promise<ProductionRun | null> {
    const found = await this.repo.findOne({ where: { id, tenantId } });
    return found ? this.mapToDomain(found) : null;
  }

  async findActiveByAsset(assetId: string, tenantId: string): Promise<ProductionRun | null> {
    const found = await this.repo.findOne({
      where: { assetId, tenantId, status: 'running' },
    });
    return found ? this.mapToDomain(found) : null;
  }

  async listByAsset(assetId: string, tenantId: string, limit: number = 30): Promise<ProductionRun[]> {
    const runs = await this.repo.find({
      where: { assetId, tenantId },
      order: { startTime: 'DESC' },
      take: limit,
    });
    return runs.map((entity) => this.mapToDomain(entity));
  }

  async listBySiteAndDate(siteId: string, startDate: Date, endDate: Date, tenantId: string): Promise<ProductionRun[]> {
    const runs = await this.repo.find({
      where: { 
        siteId, 
        tenantId,
        startTime: Between(startDate, endDate)
      },
      order: { startTime: 'ASC' },
    });
    return runs.map((entity) => this.mapToDomain(entity));
  }

  private mapToDomain(entity: ProductionRunEntity): ProductionRun {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      siteId: entity.siteId,
      startTime: entity.startTime,
      endTime: entity.endTime,
      shiftId: entity.shiftId,
      operatorId: entity.operatorId,
      plannedProductionTimeMinutes: entity.plannedProductionTimeMinutes,
      idealCycleTimeSeconds: Number(entity.idealCycleTimeSeconds),
      totalPiecesProduced: entity.totalPiecesProduced,
      goodPiecesProduced: entity.goodPiecesProduced,
      scrapPiecesProduced: entity.scrapPiecesProduced,
      status: entity.status,
      remarks: entity.remarks,
    };
  }
}
