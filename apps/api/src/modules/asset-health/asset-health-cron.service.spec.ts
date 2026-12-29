import 'reflect-metadata';
import { getQueueToken } from '@nestjs/bullmq';
import { INestApplicationContext, Logger, Module, Scope } from '@nestjs/common';
import { ModuleRef, NestFactory } from '@nestjs/core';
import { Job, type JobQueue, type JobsOptions } from 'bullmq';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ASSET_HEALTH_SCORE_REPOSITORY,
  ASSET_REPOSITORY,
  Asset,
  AssetHealthRepository,
  AssetHealthScore,
  AssetRepository,
  CALIBRATION_RECORD_REPOSITORY,
  CALIBRATION_SCHEDULE_REPOSITORY,
  DOWNTIME_REPOSITORY,
  PM_EXECUTION_LOG_REPOSITORY,
  PM_SCHEDULE_REPOSITORY,
  SPARE_PART_USAGE_REPOSITORY,
  TENANT_CONFIG_REPOSITORY,
  TenantContext,
  WORK_ORDER_REPOSITORY,
} from '@aiopsxpert/domain';
import { DistributedLockService } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import { MaintenanceJobsProcessor } from '../../scheduler/processors/maintenance.processor';
import { JOB, QUEUE_MAINTENANCE } from '../../scheduler/scheduler.constants';
import { AssetHealthCronService } from './asset-health-cron.service';
import { AssetHealthCalculator } from './asset-health.calculator';

// The entities in this library need the types that the test compiler drops. Only the lock is used here.
vi.mock('@aiopsxpert/database', () => ({ DistributedLockService: class DistributedLockService {} }));

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
/** What `findAll` returns when no limit is given. */
const DEFAULT_LIMIT = 20;
const DRIVER = 'SCHEDULER_ASSET_HEALTH_DRIVER';

let assets: Pick<Asset, 'id' | 'tenantId'>[] = [];
let savedScores: AssetHealthScore[] = [];
let failingAssetId: string | undefined;
let addedJobs: Job[] = [];

const readMaintenanceLog = vi.fn(async (_tenantId: string) => []);
const tryAcquireLock = vi.fn();
const releaseLock = vi.fn();

/** Limited, so that reading the assets with `findAll` fails the test. */
const assetRepo = {
  findAll: async (tenantId: string) => assets.filter((asset) => asset.tenantId === tenantId).slice(0, DEFAULT_LIMIT),
  listAllByTenant: async (tenantId: string) => assets.filter((asset) => asset.tenantId === tenantId),
} as Partial<AssetRepository>;

const healthRepo: Partial<AssetHealthRepository> = {
  // The latest score of each asset, as the database repository answers.
  findPortfolio: async (tenantId) => {
    const scoresOfTenant = savedScores.filter((score) => score.tenantId === tenantId);
    return [...new Map(scoresOfTenant.map((score) => [score.assetId, score])).values()];
  },
  save: async (score) => {
    if (score.assetId === failingAssetId) throw new Error('score cannot be saved');
    savedScores.push(score);
    return score;
  },
};

/** Creates each job with BullMQ's own `Job`, which refuses an id it does not accept. Needs no Redis. */
const queueWithoutRedis = {
  addBulk: async (jobs: { name: string; data: unknown; opts?: JobsOptions }[]) => {
    const jobQueue = {
      toKey: (type: string) => type,
      qualifiedName: 'test-queue',
      opts: {},
      backend: { addJob: async (_job: unknown, jobId: string) => jobId },
    } as unknown as JobQueue;
    for (const { name, data, opts } of jobs) addedJobs.push(await Job.create(jobQueue, name, data, opts));
  },
};

const findsNothing = { findByAssetId: async () => [], findByAsset: async () => [] };

@Module({
  providers: [
    AssetHealthCronService,
    AssetHealthCalculator,
    MetricsService,
    // As in AppModule, so a class that injects it could not be resolved here either.
    { provide: TenantContext, scope: Scope.REQUEST, useFactory: () => new TenantContext(TENANT_A) },
    { provide: getQueueToken(QUEUE_MAINTENANCE), useValue: queueWithoutRedis },
    { provide: DistributedLockService, useValue: { tryAcquireLock, releaseLock } },
    { provide: TENANT_CONFIG_REPOSITORY, useValue: { findAll: async () => [{ tenantId: TENANT_A }, { tenantId: TENANT_B }] } },
    { provide: ASSET_REPOSITORY, useValue: assetRepo },
    { provide: ASSET_HEALTH_SCORE_REPOSITORY, useValue: healthRepo },
    { provide: PM_EXECUTION_LOG_REPOSITORY, useValue: { findInDateRange: readMaintenanceLog } },
    { provide: PM_SCHEDULE_REPOSITORY, useValue: findsNothing },
    { provide: DOWNTIME_REPOSITORY, useValue: findsNothing },
    { provide: CALIBRATION_RECORD_REPOSITORY, useValue: findsNothing },
    { provide: CALIBRATION_SCHEDULE_REPOSITORY, useValue: findsNothing },
    { provide: SPARE_PART_USAGE_REPOSITORY, useValue: findsNothing },
    { provide: WORK_ORDER_REPOSITORY, useValue: findsNothing },
  ],
})
class AssetHealthRunModule {}

function addAssets(tenantId: string, count: number): string[] {
  const added = Array.from({ length: count }, (_, index) => ({ id: `${tenantId}-asset-${index}`, tenantId }));
  assets.push(...added);
  return added.map((asset) => asset.id);
}

const savedAssetIds = () => savedScores.map((score) => score.assetId);

describe('AssetHealthCronService', () => {
  let app: INestApplicationContext;
  let service: AssetHealthCronService;
  const warn = vi.spyOn(Logger.prototype, 'warn');

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-12-29T02:00:00Z');
    [assets, savedScores, addedJobs, failingAssetId] = [[], [], [], undefined];
    vi.clearAllMocks();
    tryAcquireLock.mockResolvedValue({ lockId: 1 });
    app = await NestFactory.createApplicationContext(AssetHealthRunModule, { logger: false });
    service = app.get(AssetHealthCronService);
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  /** Hands a job to the processor, which finds the service as it does in the API. */
  function processJob(job: Pick<Job, 'name' | 'data'>): Promise<void> {
    const processor = new MaintenanceJobsProcessor(app.get(ModuleRef), app.get(MetricsService));
    return processor.process(job as Job);
  }

  it('#368 TC1 every asset gets a score, not only the first twenty', async () => {
    const assetIds = addAssets(TENANT_A, 25);

    await service.runOnceForTenant(TENANT_A);

    expect(savedAssetIds()).toEqual(assetIds);
    expect(new Set(savedScores.map((score) => score.computedAt.toISOString()))).toEqual(new Set(['2026-12-29T02:00:00.000Z']));
    // Reading it once for each asset would read the whole tenant's log 25 times.
    expect(readMaintenanceLog).toHaveBeenCalledOnce();
  });

  it('#368 TC2 one failing asset does not stop the run', async () => {
    const [first, second, third] = addAssets(TENANT_A, 3);
    failingAssetId = first;

    // The error makes the queue try again.
    await expect(service.runOnceForTenant(TENANT_A)).rejects.toThrow('tenant-a: 1 of 3 assets failed');

    expect(savedAssetIds()).toEqual([second, third]);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(`${first} .*${TENANT_A}.*score cannot be saved`));
  });

  it('#368 TC2 a retry computes only the asset that failed', async () => {
    const [first, second] = addAssets(TENANT_A, 2);
    failingAssetId = first;
    await expect(service.runOnceForTenant(TENANT_A)).rejects.toThrow();

    failingAssetId = undefined;
    await service.runOnceForTenant(TENANT_A);

    expect(savedAssetIds()).toEqual([second, first]);
  });

  it('#368 TC3 a second run on the same day saves nothing', async () => {
    addAssets(TENANT_A, 2);
    await service.runOnceForTenant(TENANT_A);

    vi.setSystemTime('2026-12-29T23:59:00Z');
    await service.runOnceForTenant(TENANT_A);
    expect(savedScores).toHaveLength(2);

    vi.setSystemTime('2026-12-30T02:00:00Z');
    await service.runOnceForTenant(TENANT_A);
    expect(savedScores).toHaveLength(4);
  });

  it('#368 TC4 one accepted job per tenant', async () => {
    const [assetOfA] = addAssets(TENANT_A, 1);
    const [assetOfB] = addAssets(TENANT_B, 1);

    await processJob({ name: JOB.assetHealthDaily, data: {} });

    expect(addedJobs.map((job) => job.id)).toEqual([
      'asset-health.daily-for-tenant:tenant-a:2026-12-29',
      'asset-health.daily-for-tenant:tenant-b:2026-12-29',
    ]);

    const [jobOfA, jobOfB] = addedJobs;
    await processJob(jobOfA);
    expect(savedAssetIds()).toEqual([assetOfA]);
    await processJob(jobOfB);
    expect(savedAssetIds()).toEqual([assetOfA, assetOfB]);
    expect(readMaintenanceLog.mock.calls.map(([tenantId]) => tenantId)).toEqual([TENANT_A, TENANT_B]);
  });

  it('#368 TC5 the run starts without a request', async () => {
    addAssets(TENANT_A, 1);

    await processJob({ name: JOB.assetHealthDailyForTenant, data: { tenantId: TENANT_A } });

    expect(savedScores).toHaveLength(1);
  });

  // Vitest drops the parameter types that Nest reads, so the app above would not notice a parameter
  // that has only a type, such as `tenantContext: TenantContext`. With a token it would.
  it.each([AssetHealthCronService, AssetHealthCalculator])(
    '#368 TC5 every constructor parameter has an injection token: %o',
    (injectable) => {
      expect(Reflect.getMetadata('self:paramtypes', injectable)).toHaveLength(injectable.length);
    },
  );

  it('#368 without the queue the run computes every tenant, also after one that fails', async () => {
    const [failingAsset] = addAssets(TENANT_A, 1);
    const [assetOfB] = addAssets(TENANT_B, 1);
    failingAssetId = failingAsset;

    await service.runNightly();

    expect(savedAssetIds()).toEqual([assetOfB]);
    expect(releaseLock).toHaveBeenCalledWith({ lockId: 1 });
  });

  it('#368 without the queue only the server with the lock computes', async () => {
    addAssets(TENANT_A, 1);
    tryAcquireLock.mockResolvedValue(null);

    await service.runNightly();

    expect(savedScores).toEqual([]);
  });

  it('#368 with the queue switched on the timer does nothing', async () => {
    vi.stubEnv(DRIVER, 'bull');
    addAssets(TENANT_A, 1);

    await service.runNightly();

    expect(savedScores).toEqual([]);
  });
});
