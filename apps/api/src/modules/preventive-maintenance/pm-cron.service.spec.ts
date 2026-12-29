import { Job, type JobQueue, type JobsOptions, type Queue } from 'bullmq';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantConfig, TenantConfigRepository } from '@aiopsxpert/domain';
import { PmCronService } from './pm-cron.service';

describe('PmCronService', () => {
  // A test double has only what the path under test uses; T comes from the parameter it is passed to, or is written out.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  /** Creates each job with BullMQ's own `Job`, which refuses an id it does not accept. Needs no Redis. */
  function queueWithoutRedis() {
    const jobQueue = {
      toKey: (type: string) => type,
      qualifiedName: 'test-queue',
      opts: {},
      backend: { addJob: async (_job: unknown, jobId: string) => jobId },
    } as unknown as JobQueue;
    const jobs: Job[] = [];
    const add = async (name: string, data: unknown, options?: JobsOptions) => {
      const job = await Job.create(jobQueue, name, data, options);
      jobs.push(job);
      return job;
    };
    return { jobs, queue: { add } as unknown as Queue };
  }

  function setUp() {
    const { jobs, queue } = queueWithoutRedis();
    const tenants = ['tenant-a', 'tenant-b'].map((tenantId) => stub<TenantConfig>({ tenantId }));
    const service = new PmCronService(
      stub<TenantConfigRepository>({ findAll: async () => tenants }),
      stub() /* pmRepo */,
      stub() /* orchestrator */,
      stub() /* lockService */,
      stub() /* eventBus */,
      stub() /* metrics */,
      queue,
    );
    return { service, jobs };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-12-29T06:05:00Z');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("#352 TC1 BullMQ accepts the id of each tenant's job", async () => {
    const { service, jobs } = setUp();

    await service.runOnce();

    expect(jobs.map((job) => job.data.tenantId)).toEqual(['tenant-a', 'tenant-b']);
    expect(jobs.map((job) => job.id)).toEqual([
      'pm.generate-for-tenant-tenant-a-2026-12-29T06',
      'pm.generate-for-tenant-tenant-b-2026-12-29T06',
    ]);
  });

  it('#352 TC2 the id is the same within one hour and differs in the next', async () => {
    const { service, jobs } = setUp();

    await service.runOnce();
    vi.setSystemTime('2026-12-29T06:55:00Z');
    await service.runOnce();
    vi.setSystemTime('2026-12-29T07:05:00Z');
    await service.runOnce();

    const idsOfTenantA = jobs.filter((job) => job.data.tenantId === 'tenant-a').map((job) => job.id);
    expect(idsOfTenantA).toEqual([
      'pm.generate-for-tenant-tenant-a-2026-12-29T06',
      'pm.generate-for-tenant-tenant-a-2026-12-29T06',
      'pm.generate-for-tenant-tenant-a-2026-12-29T07',
    ]);
  });
});
