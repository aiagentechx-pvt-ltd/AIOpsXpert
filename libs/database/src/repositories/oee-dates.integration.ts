import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { OeeRecord } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { OeeRecordEntity } from '../entities/oee-record.entity';
import { TypeOrmOeeRepository } from './typeorm-oee.repository';

/** PostgreSQL gives a date column as text; the repository turns it into a Date. Needs DATABASE_URL to name a migrated database. */
describe('Dates of OEE records', () => {
  const TENANT = uuidv4();
  const ASSET_ID = uuidv4();
  const SITE_ID = uuidv4();
  const PROCESS_TIME_ZONE = process.env.TZ;

  let repo: TypeOrmOeeRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    repo = new TypeOrmOeeRepository(AppDataSource.getRepository(OeeRecordEntity));
  });

  afterEach(async () => {
    if (PROCESS_TIME_ZONE === undefined) delete process.env.TZ;
    else process.env.TZ = PROCESS_TIME_ZONE;
    await AppDataSource.getRepository(OeeRecordEntity).delete({ tenantId: TENANT });
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  /** 1 December in the time zone of the process, as the daily run gives it. A function, because a test changes that zone. */
  function startOfFirstDecember(): Date {
    return new Date(2026, 11, 1);
  }

  function savedRecord(date: Date): Promise<OeeRecord> {
    return repo.save({
      id: uuidv4(),
      tenantId: TENANT,
      assetId: ASSET_ID,
      siteId: SITE_ID,
      date,
      plannedProductionTime: 480,
      actualRunTime: 400,
      idealCycleTime: 1,
      totalPieces: 400,
      goodPieces: 400,
      availability: 83.33,
      performance: 100,
      quality: 100,
      oee: 83.33,
    });
  }

  const readMethods = [
    { method: 'findById', read: async (id: string) => [await repo.findById(id, TENANT)] },
    {
      method: 'findByAssetAndDate',
      read: async () => [await repo.findByAssetAndDate(ASSET_ID, startOfFirstDecember(), TENANT)],
    },
    { method: 'findLatestForAsset', read: async () => [await repo.findLatestForAsset(ASSET_ID, TENANT)] },
    { method: 'listByAsset', read: () => repo.listByAsset(ASSET_ID, TENANT) },
    { method: 'listBySite', read: () => repo.listBySite(SITE_ID, startOfFirstDecember(), TENANT) },
    { method: 'findSummary', read: () => repo.findSummary(TENANT) },
  ];

  it.each(readMethods)('#495 TC1 the date of a record read by $method is a Date', async ({ read }) => {
    const { id } = await savedRecord(startOfFirstDecember());

    const records = await read(id);

    expect(records.map((record) => record?.date)).toEqual([new Date('2026-12-01T00:00:00.000Z')]);
  });

  it.each(['UTC', 'Asia/Kolkata', 'America/Los_Angeles'])(
    '#495 TC1 a saved record has the same date as when it is read: %s',
    async (timeZone) => {
      process.env.TZ = timeZone;

      const saved = await savedRecord(startOfFirstDecember());

      expect(saved.date).toEqual(new Date('2026-12-01T00:00:00.000Z'));
      expect((await repo.findById(saved.id, TENANT))?.date).toEqual(saved.date);
    },
  );
});
