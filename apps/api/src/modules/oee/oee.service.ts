import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  OEE_REPOSITORY,
  OeeRepository,
  OeeRecord,
  ASSET_REPOSITORY,
  AssetRepository,
  AssetStatus,
  Asset,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  DowntimeRecord,
  PRODUCTION_RUN_REPOSITORY,
  ProductionRunRepository,
  ProductionRun,
  TenantContext,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { LogDowntimeRequest, LogProductionRunRequest } from '@aiopsxpert/api-contracts';

@Injectable()
export class OeeService {
  private readonly logger = new Logger(OeeService.name);

  constructor(
    @Inject(OEE_REPOSITORY)
    private readonly oeeRepository: OeeRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepository: AssetRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepository: DowntimeRepository,
    @Inject(PRODUCTION_RUN_REPOSITORY)
    private readonly productionRunRepository: ProductionRunRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async getOeeSummary(siteId?: string, from?: Date, to?: Date): Promise<OeeRecord[]> {
    return this.oeeRepository.findSummary(this.tenantId, siteId, from, to);
  }

  async getOeeTrend(assetId: string, period: 'daily' | 'weekly' | 'monthly', days: number): Promise<any[]> {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - days);

    // In a real implementation, this would aggregate by period
    // For now, we fetch daily records and group them in memory or return as is
    const records = await this.oeeRepository.findSummary(this.tenantId, undefined, from, to);
    const assetRecords = records.filter((r) => r.assetId === assetId);

    // Sort chronologically
    assetRecords.sort((a, b) => a.date.getTime() - b.date.getTime());

    return assetRecords.map((r) => ({
      date: r.date.toISOString().split('T')[0],
      oee: r.oee,
      availability: r.availability,
      performance: r.performance,
      quality: r.quality,
    }));
  }

  async logDowntime(request: LogDowntimeRequest): Promise<DowntimeRecord> {
    const record: DowntimeRecord = {
      id: uuidv4(),
      tenantId: this.tenantId,
      assetId: request.assetId,
      startedAt: new Date(request.startedAt),
      endedAt: request.endedAt ? new Date(request.endedAt) : undefined,
      causeCategory: request.causeCategory,
      reportedBy: request.reportedBy,
      reportedAt: new Date(),
      impactDescription: request.impactDescription,
      isPlanned: request.isPlanned || false,
    };

    if (record.endedAt) {
      record.durationMinutes = Math.floor((record.endedAt.getTime() - record.startedAt.getTime()) / (1000 * 60));
    }

    return this.downtimeRepository.save(record);
  }

  async getDowntimeEvents(assetId: string): Promise<DowntimeRecord[]> {
    return this.downtimeRepository.findByAssetId(this.tenantId, assetId);
  }

  async getBenchmark(groupBy: 'site' | 'assetType', days = 30): Promise<any[]> {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - days);

    const records = await this.oeeRepository.findSummary(this.tenantId, undefined, from, to);

    const assets = await this.assetRepository.listAllByTenant(this.tenantId);
    const assetMap = new Map(assets.map((a) => [a.id, a]));

    const groups = new Map<
      string,
      { oeeSum: number; count: number; availability: number; performance: number; quality: number }
    >();

    for (const record of records) {
      const asset = assetMap.get(record.assetId);
      const key = groupBy === 'site' ? (record.siteId ?? 'unknown') : (asset?.assetType ?? 'unknown');
      const existing = groups.get(key) ?? { oeeSum: 0, count: 0, availability: 0, performance: 0, quality: 0 };
      groups.set(key, {
        oeeSum: existing.oeeSum + record.oee,
        count: existing.count + 1,
        availability: existing.availability + record.availability,
        performance: existing.performance + record.performance,
        quality: existing.quality + record.quality,
      });
    }

    return Array.from(groups.entries())
      .map(([key, data]) => ({
        group: key,
        avgOee: Number((data.oeeSum / data.count).toFixed(1)),
        avgAvailability: Number((data.availability / data.count).toFixed(1)),
        avgPerformance: Number((data.performance / data.count).toFixed(1)),
        avgQuality: Number((data.quality / data.count).toFixed(1)),
        recordCount: data.count,
      }))
      .sort((a, b) => b.avgOee - a.avgOee);
  }

  async logProductionRun(request: LogProductionRunRequest): Promise<ProductionRun> {
    const run: ProductionRun = {
      id: uuidv4(),
      tenantId: this.tenantId,
      assetId: request.assetId,
      siteId: request.siteId,
      startTime: new Date(request.startTime),
      endTime: request.endTime ? new Date(request.endTime) : undefined,
      plannedProductionTimeMinutes: request.plannedProductionTimeMinutes,
      idealCycleTimeSeconds: request.idealCycleTimeSeconds,
      totalPiecesProduced: request.totalPiecesProduced,
      goodPiecesProduced: request.goodPiecesProduced,
      scrapPiecesProduced: request.totalPiecesProduced - request.goodPiecesProduced,
      operatorId: request.operatorId,
      remarks: request.remarks,
      status: request.endTime ? 'completed' : 'running',
    };

    return this.productionRunRepository.save(run);
  }
}
