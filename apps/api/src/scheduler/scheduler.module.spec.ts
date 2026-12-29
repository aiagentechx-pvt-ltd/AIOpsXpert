import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Loading the module opens a Redis connection and loads the services and tables behind the processors, which these
// tests do not need.
vi.mock('./scheduler.connection', () => ({ buildSchedulerRedis: () => ({}) }));
vi.mock('./processors/maintenance.processor', () => ({ MaintenanceJobsProcessor: class MaintenanceJobsProcessor {} }));
vi.mock('./processors/system.processor', () => ({ SystemJobsProcessor: class SystemJobsProcessor {} }));
vi.mock('./processors/integration.processor', () => ({ IntegrationJobsProcessor: class IntegrationJobsProcessor {} }));
vi.mock('@aiopsxpert/database', () => ({
  AppDataSource: {},
  AuditJobRunEntity: class {},
  TypeOrmAuditJobRunRepository: class {},
}));

const JOB_PROCESSORS = ['MaintenanceJobsProcessor', 'SystemJobsProcessor', 'IntegrationJobsProcessor'];

/** The role is read when the module is loaded, so each role needs a fresh copy. Names, because its classes are new too. */
async function providerNamesFor(role: string | undefined): Promise<string[]> {
  vi.stubEnv('SCHEDULER_ROLE', role);
  const { SchedulerModule } = await import('./scheduler.module');
  const providers: { name?: string }[] = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, SchedulerModule);
  return providers.map((provider) => provider.name ?? 'not a class');
}

describe('SchedulerModule', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('#385 TC1 an API pod has no job processor', async () => {
    const providerNames = await providerNamesFor('api');

    expect(providerNames.filter((name) => JOB_PROCESSORS.includes(name))).toEqual([]);
    expect(providerNames).toContain('SchedulerBootstrap');
  });

  it.each([{ role: 'worker' }, { role: 'all' }, { role: undefined }])('#385 TC2 the role $role runs jobs', async ({ role }) => {
    const providerNames = await providerNamesFor(role);

    expect(providerNames).toEqual(expect.arrayContaining(JOB_PROCESSORS));
  });
});
