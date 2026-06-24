import { IsNull, Repository } from 'typeorm';
import type {
  AssetBaselineV2,
  AssetBaselineV2LookupKey,
  AssetBaselineV2Repository,
  AssetOperatingStateV2,
  AssetOperatingStateV2Repository,
  DetectorConfigV2,
  DetectorConfigV2Repository,
  DriftEvent,
  DriftEventRepository,
} from '@aiopsxpert/domain';
import { AssetOperatingStateV2Entity } from '../entities/asset-operating-state-v2.entity';
import { AssetBaselineV2Entity } from '../entities/asset-baseline-v2.entity';
import { DetectorConfigV2Entity } from '../entities/detector-config-v2.entity';
import { DriftEventEntity } from '../entities/drift-event.entity';

export class TypeOrmAssetOperatingStateV2Repository implements AssetOperatingStateV2Repository {
  constructor(private readonly repo: Repository<AssetOperatingStateV2Entity>) {}

  private toDomain(e: AssetOperatingStateV2Entity): AssetOperatingStateV2 {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      stateLabel: e.stateLabel as AssetOperatingStateV2['stateLabel'],
      centroidVector: JSON.parse(e.centroidVector) as number[],
      sampleCount: e.sampleCount,
      firstSeenAt: e.firstSeenAt,
      lastSeenAt: e.lastSeenAt,
    };
  }

  async upsert(state: AssetOperatingStateV2): Promise<AssetOperatingStateV2> {
    const e = new AssetOperatingStateV2Entity();
    e.id = state.id;
    e.tenantId = state.tenantId;
    e.assetId = state.assetId;
    e.stateLabel = state.stateLabel;
    e.centroidVector = JSON.stringify(state.centroidVector);
    e.sampleCount = state.sampleCount;
    e.firstSeenAt = state.firstSeenAt;
    e.lastSeenAt = state.lastSeenAt;
    const saved = await this.repo.save(e);
    return this.toDomain(saved);
  }

  async findByAsset(tenantId: string, assetId: string): Promise<AssetOperatingStateV2[]> {
    const rows = await this.repo.find({ where: { tenantId, assetId } });
    return rows.map((r) => this.toDomain(r));
  }
}

export class TypeOrmAssetBaselineV2Repository implements AssetBaselineV2Repository {
  constructor(private readonly repo: Repository<AssetBaselineV2Entity>) {}

  private toDomain(e: AssetBaselineV2Entity): AssetBaselineV2 {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      readingType: e.readingType,
      shiftId: e.shiftId,
      dayType: e.dayType as AssetBaselineV2['dayType'],
      operatingStateId: e.operatingStateId,
      ewmaMean: e.ewmaMean,
      ewmaVariance: e.ewmaVariance,
      mad: e.mad,
      median: e.median,
      p99: e.p99,
      p01: e.p01,
      decayFactor: e.decayFactor,
      sampleCount: e.sampleCount,
      updatedAt: e.updatedAt,
    };
  }

  async upsert(baseline: AssetBaselineV2): Promise<AssetBaselineV2> {
    const e = new AssetBaselineV2Entity();
    Object.assign(e, baseline);
    const saved = await this.repo.save(e);
    return this.toDomain(saved);
  }

  async findOne(key: AssetBaselineV2LookupKey): Promise<AssetBaselineV2 | null> {
    const where: Record<string, unknown> = {
      tenantId: key.tenantId,
      assetId: key.assetId,
      readingType: key.readingType,
      dayType: key.dayType,
    };
    where.shiftId = key.shiftId ?? IsNull();
    where.operatingStateId = key.operatingStateId ?? IsNull();
    const row = await this.repo.findOne({ where });
    return row ? this.toDomain(row) : null;
  }

  async resetForAsset(tenantId: string, assetId: string, readingType?: string): Promise<number> {
    const where: Record<string, unknown> = { tenantId, assetId };
    if (readingType) where.readingType = readingType;
    const result = await this.repo.update(where, { ewmaMean: 0, ewmaVariance: 0, sampleCount: 0, mad: 0 });
    return result.affected ?? 0;
  }

  async findByAsset(tenantId: string, assetId: string): Promise<AssetBaselineV2[]> {
    const rows = await this.repo.find({ where: { tenantId, assetId } });
    return rows.map((r) => this.toDomain(r));
  }
}

export class TypeOrmDetectorConfigV2Repository implements DetectorConfigV2Repository {
  constructor(private readonly repo: Repository<DetectorConfigV2Entity>) {}

  private toDomain(e: DetectorConfigV2Entity): DetectorConfigV2 {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      readingType: e.readingType,
      detectorKind: e.detectorKind as DetectorConfigV2['detectorKind'],
      thresholdValue: e.thresholdValue,
      evaluatedAt: e.evaluatedAt,
    };
  }

  async upsert(config: DetectorConfigV2): Promise<DetectorConfigV2> {
    const e = new DetectorConfigV2Entity();
    Object.assign(e, config);
    const saved = await this.repo.save(e);
    return this.toDomain(saved);
  }

  async findOne(tenantId: string, assetId: string, readingType: string): Promise<DetectorConfigV2 | null> {
    const row = await this.repo.findOne({ where: { tenantId, assetId, readingType } });
    return row ? this.toDomain(row) : null;
  }
}

export class TypeOrmDriftEventRepository implements DriftEventRepository {
  constructor(private readonly repo: Repository<DriftEventEntity>) {}

  private toDomain(e: DriftEventEntity): DriftEvent {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      readingType: e.readingType,
      baselineId: e.baselineId,
      ksStatistic: e.ksStatistic,
      pValue: e.pValue,
      detectedAt: e.detectedAt,
      retrainQueued: e.retrainQueued,
    };
  }

  async save(event: DriftEvent): Promise<DriftEvent> {
    const e = new DriftEventEntity();
    Object.assign(e, event);
    const saved = await this.repo.save(e);
    return this.toDomain(saved);
  }

  async recentForAsset(tenantId: string, assetId: string, since: Date): Promise<DriftEvent[]> {
    const rows = await this.repo
      .createQueryBuilder('e')
      .where('e.tenantId = :tenantId', { tenantId })
      .andWhere('e.assetId = :assetId', { assetId })
      .andWhere('e.detectedAt >= :since', { since })
      .orderBy('e.detectedAt', 'DESC')
      .getMany();
    return rows.map((r) => this.toDomain(r));
  }
}
