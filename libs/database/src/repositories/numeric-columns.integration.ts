import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ExchangeRate,
  IntervalType,
  MeterReading,
  OeeRecord,
  PmExecutionLog,
  ProductionRun,
  UserRole,
  WoTask,
  WoTaskStatus,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { CurrencyMasterEntity, ExchangeRateEntity } from '../entities/financial.entity';
import { MeterReadingEntity } from '../entities/meter-reading.entity';
import { OeeRecordEntity } from '../entities/oee-record.entity';
import { PmExecutionLogEntity } from '../entities/pm-execution-log.entity';
import { ProductionRunEntity } from '../entities/production-run.entity';
import { WoTaskAssignmentEntity, WoTaskEntity } from '../entities/task.entity';
import { TypeOrmFinancialRepository } from './typeorm-financial.repository';
import { TypeOrmMeterReadingRepository } from './typeorm-meter-reading.repository';
import { TypeOrmOeeRepository } from './typeorm-oee.repository';
import { TypeOrmPmExecutionLogRepository } from './typeorm-pm-execution-log.repository';
import { TypeOrmProductionRunRepository } from './typeorm-production-run.repository';
import { TypeOrmTaskRepository } from './typeorm-task.repository';

/** PostgreSQL gives a numeric column as text; the repositories turn it into a number. Needs DATABASE_URL to name a migrated database. */
describe('Numeric columns', () => {
  const TENANT = uuidv4();
  const ASSET_ID = uuidv4();
  const SITE_ID = uuidv4();
  const DAY = new Date('2026-12-01T00:00:00.000Z');
  const NOON = new Date('2026-12-01T12:00:00.000Z');
  const NEXT_DAY = new Date('2026-12-02T00:00:00.000Z');
  // Exchange rates belong to no tenant, so a code that no currency has keeps this one apart.
  const BASE_CURRENCY = uuidv4().slice(0, 3);

  /** One stored OEE record, as the save and each read give it back. */
  async function savedAndReadOeeRecords(): Promise<(OeeRecord | null)[]> {
    const repo = new TypeOrmOeeRepository(AppDataSource.getRepository(OeeRecordEntity));
    const saved = await repo.save({
      id: uuidv4(),
      tenantId: TENANT,
      assetId: ASSET_ID,
      siteId: SITE_ID,
      date: DAY,
      plannedProductionTime: 480.5,
      actualRunTime: 400.25,
      idealCycleTime: 0.75,
      totalPieces: 500,
      goodPieces: 490,
      availability: 83.3,
      performance: 93.7,
      quality: 98,
      oee: 76.49,
    });
    return [
      saved,
      await repo.findById(saved.id, TENANT),
      await repo.findByAssetAndDate(ASSET_ID, DAY, TENANT),
      await repo.findLatestForAsset(ASSET_ID, TENANT),
      ...(await repo.listByAsset(ASSET_ID, TENANT)),
      ...(await repo.listBySite(SITE_ID, DAY, TENANT)),
      ...(await repo.findSummary(TENANT)),
    ];
  }

  async function savedAndReadProductionRuns(): Promise<(ProductionRun | null)[]> {
    const repo = new TypeOrmProductionRunRepository(AppDataSource.getRepository(ProductionRunEntity));
    const saved = await repo.save({
      id: uuidv4(),
      tenantId: TENANT,
      assetId: ASSET_ID,
      siteId: SITE_ID,
      startTime: NOON,
      plannedProductionTimeMinutes: 480,
      idealCycleTimeSeconds: 30.5,
      totalPiecesProduced: 500,
      goodPiecesProduced: 490,
      scrapPiecesProduced: 10,
      status: 'running',
    });
    return [
      saved,
      await repo.findById(saved.id, TENANT),
      await repo.findActiveByAsset(ASSET_ID, TENANT),
      ...(await repo.listByAsset(ASSET_ID, TENANT)),
      ...(await repo.listBySiteAndDate(SITE_ID, DAY, NEXT_DAY, TENANT)),
    ];
  }

  async function savedAndReadMeterReadings(): Promise<(MeterReading | null)[]> {
    const repo = new TypeOrmMeterReadingRepository(AppDataSource.getRepository(MeterReadingEntity));
    const saved = await repo.save({
      id: uuidv4(),
      tenantId: TENANT,
      assetId: ASSET_ID,
      readingDate: NOON,
      value: 1250.75,
      meterType: IntervalType.Hours,
      recordedBy: 'operator-1',
      source: 'manual',
    });
    return [
      saved,
      await repo.findLatestForAsset(TENANT, ASSET_ID, IntervalType.Hours),
      ...(await repo.findHistory(TENANT, ASSET_ID, DAY, NEXT_DAY)),
    ];
  }

  async function savedAndReadExchangeRates(): Promise<(ExchangeRate | null)[]> {
    const repo = new TypeOrmFinancialRepository(
      AppDataSource.getRepository(CurrencyMasterEntity),
      AppDataSource.getRepository(ExchangeRateEntity),
    );
    const saved = await repo.saveExchangeRate({
      id: uuidv4(),
      baseCurrencyCode: BASE_CURRENCY,
      targetCurrencyCode: 'INR',
      rate: 83.123456,
      effectiveDate: DAY,
      source: 'manual',
    });
    return [saved, await repo.findLatestExchangeRate(BASE_CURRENCY, 'INR'), ...(await repo.findExchangeRates(BASE_CURRENCY))];
  }

  async function savedAndReadMaintenanceLogs(meterValueAtExecution?: number): Promise<(PmExecutionLog | null)[]> {
    const repo = new TypeOrmPmExecutionLogRepository(AppDataSource.getRepository(PmExecutionLogEntity));
    const scheduleId = uuidv4();
    const saved = await repo.save({
      id: uuidv4(),
      tenantId: TENANT,
      scheduleId,
      executionDate: NOON,
      scheduledDate: NOON,
      idempotencyKey: scheduleId,
      status: 'generated',
      generatedBy: 'scheduler',
      meterValueAtExecution,
      createdAt: NOON,
    });
    return [saved, await repo.findByIdempotencyKey(TENANT, scheduleId), ...(await repo.findByScheduleId(TENANT, scheduleId))];
  }

  async function savedAndReadTasks(measurementValue?: number): Promise<(WoTask | null)[]> {
    const repo = new TypeOrmTaskRepository(
      AppDataSource.getRepository(WoTaskEntity),
      AppDataSource.getRepository(WoTaskAssignmentEntity),
    );
    const workOrderId = uuidv4();
    const saved = await repo.saveTask({
      id: uuidv4(),
      tenantId: TENANT,
      workOrderId,
      taskTemplateId: uuidv4(),
      name: 'Measure the vibration',
      status: WoTaskStatus.InProgress,
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 30,
      slaBreached: false,
      isPaused: false,
      pauseCount: 0,
      requiresLoto: false,
      lotoStatus: 'pending',
      measurementValue,
      version: 1,
    });
    return [saved, await repo.findTaskById(TENANT, saved.id), ...(await repo.listTasksByWorkOrder(TENANT, workOrderId))];
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
  });

  afterAll(async () => {
    for (const entity of [OeeRecordEntity, ProductionRunEntity, MeterReadingEntity, PmExecutionLogEntity, WoTaskEntity]) {
      await AppDataSource.getRepository(entity).delete({ tenantId: TENANT });
    }
    await AppDataSource.getRepository(ExchangeRateEntity).delete({ baseCurrencyCode: BASE_CURRENCY });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it.each([
    {
      repository: 'OEE records',
      savedAndRead: savedAndReadOeeRecords,
      recordCount: 7,
      figures: {
        plannedProductionTime: 480.5,
        actualRunTime: 400.25,
        idealCycleTime: 0.75,
        availability: 83.3,
        performance: 93.7,
        quality: 98,
        oee: 76.49,
      },
    },
    {
      repository: 'production runs',
      savedAndRead: savedAndReadProductionRuns,
      recordCount: 5,
      figures: { idealCycleTimeSeconds: 30.5 },
    },
    { repository: 'meter readings', savedAndRead: savedAndReadMeterReadings, recordCount: 3, figures: { value: 1250.75 } },
    { repository: 'exchange rates', savedAndRead: savedAndReadExchangeRates, recordCount: 3, figures: { rate: 83.123456 } },
    {
      repository: 'maintenance logs',
      savedAndRead: () => savedAndReadMaintenanceLogs(320.25),
      recordCount: 3,
      figures: { meterValueAtExecution: 320.25 },
    },
    { repository: 'tasks', savedAndRead: () => savedAndReadTasks(4.5), recordCount: 3, figures: { measurementValue: 4.5 } },
    {
      repository: 'maintenance logs, a value of 0',
      savedAndRead: () => savedAndReadMaintenanceLogs(0),
      recordCount: 3,
      figures: { meterValueAtExecution: 0 },
    },
    {
      repository: 'tasks, a value of 0',
      savedAndRead: () => savedAndReadTasks(0),
      recordCount: 3,
      figures: { measurementValue: 0 },
    },
  ])('#472 TC1 a stored figure is read as a number: $repository', async ({ savedAndRead, recordCount, figures }) => {
    const records = await savedAndRead();

    expect(records).toHaveLength(recordCount);
    for (const record of records) {
      expect(record).toMatchObject(figures);
    }
  });

  it.each([
    { repository: 'maintenance logs', savedAndRead: () => savedAndReadMaintenanceLogs(), field: 'meterValueAtExecution' },
    { repository: 'tasks', savedAndRead: () => savedAndReadTasks(), field: 'measurementValue' },
  ])('#472 TC2 a missing value stays missing: $repository', async ({ savedAndRead, field }) => {
    const records = await savedAndRead();

    expect(records).toHaveLength(3);
    for (const record of records) {
      expect(record).toHaveProperty(field, null);
    }
  });
});
