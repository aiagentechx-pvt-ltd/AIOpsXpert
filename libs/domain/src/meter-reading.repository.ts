import { MeterReading } from './interfaces';

export interface MeterReadingRepository {
  save(reading: MeterReading): Promise<MeterReading>;
  findLatestForAsset(tenantId: string, assetId: string, meterType: string): Promise<MeterReading | null>;
  findHistory(tenantId: string, assetId: string, from: Date, to: Date): Promise<MeterReading[]>;
}
