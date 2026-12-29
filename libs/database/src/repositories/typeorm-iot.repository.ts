import { In, Repository, Between, MoreThan } from 'typeorm';
import {
  SensorDevice,
  SensorReading,
  AssetHealthScore,
  ConditionThreshold,
  SensorAlert,
  AssetRiskScore,
  SensorDeviceRepository,
  SensorReadingRepository,
  AssetHealthRepository,
  ConditionThresholdRepository,
  SensorAlertRepository,
  AssetRiskRepository,
} from '@aiopsxpert/domain';
import {
  SensorDeviceEntity,
  SensorReadingEntity,
  AssetHealthScoreEntity,
  ConditionThresholdEntity,
  SensorAlertEntity,
  AssetRiskScoreEntity,
} from '../entities';

export class TypeOrmSensorDeviceRepository implements SensorDeviceRepository {
  constructor(private readonly repo: Repository<SensorDeviceEntity>) {}

  async register(device: SensorDevice): Promise<SensorDevice> {
    const saved = await this.repo.save(this.repo.create(device));
    return this.mapToDomain(saved);
  }

  async findByAsset(tenantId: string, assetId: string): Promise<SensorDevice[]> {
    const entities = await this.repo.find({ where: { tenantId, assetId, isDeleted: false } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findByTenant(tenantId: string): Promise<SensorDevice[]> {
    const entities = await this.repo.find({ where: { tenantId, isDeleted: false } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async updateHeartbeat(tenantId: string, deviceId: string, heartbeat: Date): Promise<void> {
    await this.repo.update({ tenantId, id: deviceId }, { lastHeartbeat: heartbeat });
  }

  async deactivate(tenantId: string, deviceId: string): Promise<void> {
    await this.repo.update({ tenantId, id: deviceId }, { isDeleted: true });
  }

  private mapToDomain(entity: SensorDeviceEntity): SensorDevice {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      siteId: entity.siteId,
      deviceType: entity.deviceType,
      protocol: entity.protocol,
      status: entity.status,
      credentials: entity.credentials,
      lastHeartbeat: entity.lastHeartbeat,
    };
  }
}

export class TypeOrmSensorReadingRepository implements SensorReadingRepository {
  constructor(private readonly repo: Repository<SensorReadingEntity>) {}

  async bulkInsert(readings: SensorReading[]): Promise<void> {
    // Uses standard TypeORM insert. For Timescale, this operates on the hypertable.
    await this.repo.insert(readings);
  }

  async findByAsset(tenantId: string, assetId: string, from: Date, to: Date): Promise<SensorReading[]> {
    const entities = await this.repo.find({
      where: { tenantId, assetId, timestamp: Between(from, to) },
      order: { timestamp: 'ASC' },
    });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findLatest(tenantId: string, deviceId: string): Promise<SensorReading | null> {
    const entity = await this.repo.findOne({
      where: { tenantId, deviceId },
      order: { timestamp: 'DESC' },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  private mapToDomain(entity: SensorReadingEntity): SensorReading {
    return {
      id: entity.id!,
      tenantId: entity.tenantId,
      deviceId: entity.deviceId,
      assetId: entity.assetId,
      readingType: entity.readingType,
      value: Number(entity.value),
      unit: entity.unit,
      timestamp: entity.timestamp,
      quality: entity.quality,
      idempotencyKey: entity.idempotencyKey,
      eventVersion: entity.eventVersion,
    };
  }

  async getAggregates(
    tenantId: string,
    assetId: string,
    readingType: string,
    from: Date,
    to: Date,
    interval: string,
  ): Promise<any[]> {
    // TimescaleDB specific query for time_bucket aggregates
    const query = this.repo
      .createQueryBuilder('sr')
      .select(`time_bucket('${interval}', sr.timestamp)`, 'bucket')
      .addSelect('AVG(sr.value)', 'avg_value')
      .addSelect('MAX(sr.value)', 'max_value')
      .addSelect('MIN(sr.value)', 'min_value')
      .where('sr.tenant_id = :tenantId', { tenantId })
      .andWhere('sr.asset_id = :assetId', { assetId })
      .andWhere('sr.reading_type = :readingType', { readingType })
      .andWhere('sr.timestamp BETWEEN :from AND :to', { from, to })
      .groupBy('bucket')
      .orderBy('bucket', 'ASC');

    return await query.getRawMany();
  }

  /**
   * Ranks the top N assets by mean reading over the window. Used by the
   * power-consumption dashboard widget to pick the heaviest energy consumers.
   * Pure SQL — no in-memory rollup — so it stays cheap even with millions of rows
   * in the hypertable.
   */
  async getTopConsumers(
    tenantId: string,
    readingType: string,
    from: Date,
    to: Date,
    limit: number,
  ): Promise<Array<{ assetId: string; avgValue: number; sampleCount: number }>> {
    const rows = await this.repo
      .createQueryBuilder('sr')
      .select('sr.asset_id', 'asset_id')
      .addSelect('AVG(sr.value)', 'avg_value')
      .addSelect('COUNT(*)', 'sample_count')
      .where('sr.tenant_id = :tenantId', { tenantId })
      .andWhere('sr.reading_type = :readingType', { readingType })
      .andWhere('sr.timestamp BETWEEN :from AND :to', { from, to })
      .groupBy('sr.asset_id')
      .orderBy('avg_value', 'DESC')
      .limit(limit)
      .getRawMany();

    return rows.map((row) => ({
      assetId: row.asset_id,
      avgValue: row.avg_value !== null ? Number(row.avg_value) : 0,
      sampleCount: row.sample_count !== null ? Number(row.sample_count) : 0,
    }));
  }
}

export class TypeOrmConditionThresholdRepository implements ConditionThresholdRepository {
  constructor(private readonly repo: Repository<ConditionThresholdEntity>) {}

  async save(threshold: ConditionThreshold): Promise<ConditionThreshold> {
    const saved = await this.repo.save(this.repo.create(threshold));
    return this.mapToDomain(saved);
  }

  async findByAsset(tenantId: string, assetId: string): Promise<ConditionThreshold[]> {
    const entities = await this.repo.find({ where: { tenantId, assetId, isDeleted: false } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findByReadingType(tenantId: string, readingType: string): Promise<ConditionThreshold[]> {
    const entities = await this.repo.find({ where: { tenantId, readingType, isDeleted: false } });
    return entities.map((e) => this.mapToDomain(e));
  }

  private mapToDomain(entity: ConditionThresholdEntity): ConditionThreshold {
    return {
      id: entity.id!,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      readingType: entity.readingType,
      warningValue: Number(entity.warningValue),
      criticalValue: Number(entity.criticalValue),
      operator: entity.operator as any,
      sustainedDurationMinutes: entity.sustainedDurationMinutes,
      action: entity.action as any,
    };
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repo.update({ tenantId, id }, { isDeleted: true });
  }
}

export class TypeOrmSensorAlertRepository implements SensorAlertRepository {
  constructor(private readonly repo: Repository<SensorAlertEntity>) {}

  async save(alert: SensorAlert): Promise<SensorAlert> {
    const saved = await this.repo.save(this.repo.create(alert));
    return saved;
  }

  async findActive(tenantId: string, assetId?: string): Promise<SensorAlert[]> {
    const q: any = { tenantId, resolvedAt: null };
    if (assetId) q.assetId = assetId;
    return await this.repo.find({ where: q, order: { createdAt: 'DESC' } });
  }

  async acknowledge(tenantId: string, alertId: string, acknowledgedAt: Date): Promise<void> {
    await this.repo.update({ tenantId, id: alertId }, { acknowledgedAt });
  }

  async resolve(tenantId: string, alertId: string, resolvedAt: Date): Promise<void> {
    await this.repo.update({ tenantId, id: alertId }, { resolvedAt });
  }
}

export class TypeOrmAssetRiskRepository implements AssetRiskRepository {
  constructor(private readonly repo: Repository<AssetRiskScoreEntity>) {}

  async upsert(risk: AssetRiskScore): Promise<AssetRiskScore> {
    // An asset can have several rows from earlier runs. The one that changed last is updated each time.
    // The older rows stay, and `countHighRisk` still counts them.
    const existingScore = await this.repo.findOne({
      where: { tenantId: risk.tenantId, assetId: risk.assetId, isDeleted: false },
      order: { updatedAt: 'DESC' },
    });
    if (existingScore) {
      existingScore.probabilityOfFailure = risk.probabilityOfFailure;
      // Null, because TypeORM leaves a column alone when it is given undefined.
      existingScore.estimatedTimeUntilFailureHours = risk.estimatedTimeUntilFailureHours ?? null;
      existingScore.criticalityScore = risk.criticalityScore;
      existingScore.totalRiskScore = risk.totalRiskScore;
      return this.toDomain(await this.repo.save(existingScore));
    }

    const entity = this.repo.create(risk as any) as unknown as AssetRiskScoreEntity;
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findByAsset(tenantId: string, assetId: string): Promise<AssetRiskScore | null> {
    const entity = await this.repo.findOne({ where: { tenantId, assetId } });
    return entity ? this.toDomain(entity) : null;
  }

  async countHighRisk(tenantId: string, assetIds?: string[]): Promise<number> {
    return await this.repo.count({
      where: {
        tenantId,
        ...(assetIds && { assetId: In(assetIds) }),
        probabilityOfFailure: MoreThan(0.7),
      },
    });
  }

  private toDomain(entity: AssetRiskScoreEntity): AssetRiskScore {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      score: (entity as any).score || 0,
      criticality: (entity as any).criticality || 'low',
      factors: (entity as any).factors || {},
      calculatedAt: (entity as any).calculatedAt || new Date(),
      probabilityOfFailure: entity.probabilityOfFailure,
      estimatedTimeUntilFailureHours: entity.estimatedTimeUntilFailureHours,
      criticalityScore: entity.criticalityScore,
      totalRiskScore: entity.totalRiskScore,
      updatedAt: entity.updatedAt,
    };
  }
}
