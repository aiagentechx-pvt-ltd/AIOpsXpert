import { Injectable, Inject } from '@nestjs/common';
import { SENSOR_READING_REPOSITORY, SensorReadingRepository } from '@aiopsxpert/domain';

@Injectable()
export class IotQueryService {
  constructor(
    @Inject(SENSOR_READING_REPOSITORY) private readonly readings: SensorReadingRepository,
  ) {}

  async getPowerConsumption(
    tenantId: string,
    assetId: string,
    readingType: string,
    from: Date,
    to: Date,
    interval: string,
  ) {
    const buckets = await (this.readings as any).getAggregates(tenantId, assetId, readingType, from, to, interval);
    return buckets.map((b: any) => ({
      bucket: b.bucket,
      avg: b.avg_value !== null ? Number(b.avg_value) : null,
      min: b.min_value !== null ? Number(b.min_value) : null,
      max: b.max_value !== null ? Number(b.max_value) : null,
    }));
  }

  getTopConsumers(tenantId: string, readingType: string, from: Date, to: Date, limit: number) {
    return (this.readings as any).getTopConsumers?.(tenantId, readingType, from, to, limit) ?? [];
  }
}
