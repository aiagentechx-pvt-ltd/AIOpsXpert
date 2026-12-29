import { afterEach, describe, expect, it } from 'vitest';
import {
  JOB,
  JOB_CRON,
  JOB_DRIVER_ENV,
  JOB_PRIORITY,
  JOB_RETRY,
  JOB_TO_QUEUE,
  QUEUES,
  QUEUE_INTEGRATION,
  QUEUE_MAINTENANCE,
  QUEUE_SYSTEM,
  isBullDriver,
  queueRateLimit,
  schedulerRole,
  tenantJobPriority,
} from './scheduler.constants';

describe('scheduler.constants', () => {
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });

  it('routes every job to one of the canonical queues', () => {
    for (const name of Object.values(JOB)) {
      const queue = JOB_TO_QUEUE[name];
      expect(QUEUES).toContain(queue);
    }
  });

  it('only notification-fanout jobs route to integration-jobs', () => {
    const integrationJobNames = (Object.entries(JOB_TO_QUEUE) as [string, string][])
      .filter(([, q]) => q === QUEUE_INTEGRATION)
      .map(([name]) => name);
    expect(integrationJobNames).toEqual(expect.arrayContaining([JOB.notificationSend, JOB.escalationNotify]));
    expect(integrationJobNames).toHaveLength(2);
  });

  it('escalation has attempts=1 (fail loud)', () => {
    expect(JOB_RETRY[JOB.escalationEvaluate].attempts).toBe(1);
  });

  it('daily crons get 3 retries with exponential backoff', () => {
    for (const jobName of [
      JOB.pmGenerate,
      JOB.calibrationGenerateWo,
      JOB.predictiveDailyRisk,
      JOB.oeeDailyRollup,
      JOB.adminHealthScore,
      JOB.fxSync,
    ] as const) {
      expect(JOB_RETRY[jobName].attempts).toBe(3);
      expect(JOB_RETRY[jobName].backoffDelayMs).toBeGreaterThan(0);
    }
  });

  it('cron expressions match the legacy @Cron cadences', () => {
    expect(JOB_CRON[JOB.escalationEvaluate]).toBe('*/5 * * * *');
    expect(JOB_CRON[JOB.pmGenerate]).toBe('0 * * * *');
    expect(JOB_CRON[JOB.adminHealthScore]).toBe('0 1 * * *');
    expect(JOB_CRON[JOB.fxSync]).toBe('0 0 * * *');
    expect(JOB_CRON[JOB.auditMirror]).toBe('15 0 * * *'); // After daily crons settle
  });

  it('isBullDriver reads the per-job env var', () => {
    expect(JOB_DRIVER_ENV[JOB.fxSync]).toBe('SCHEDULER_FX_DRIVER');

    process.env.SCHEDULER_FX_DRIVER = 'bull';
    expect(isBullDriver(JOB.fxSync)).toBe(true);
    process.env.SCHEDULER_FX_DRIVER = 'legacy';
    expect(isBullDriver(JOB.fxSync)).toBe(false);
    delete process.env.SCHEDULER_FX_DRIVER;
    expect(isBullDriver(JOB.fxSync)).toBe(false);
  });

  it('schedulerRole defaults to "all" and recognises api / worker', () => {
    delete process.env.SCHEDULER_ROLE;
    expect(schedulerRole()).toBe('all');
    process.env.SCHEDULER_ROLE = 'api';
    expect(schedulerRole()).toBe('api');
    process.env.SCHEDULER_ROLE = 'worker';
    expect(schedulerRole()).toBe('worker');
    process.env.SCHEDULER_ROLE = 'junk';
    expect(schedulerRole()).toBe('all');
  });

  it('all three queues have jobs assigned', () => {
    const used = new Set(Object.values(JOB_TO_QUEUE));
    expect(used.has(QUEUE_MAINTENANCE)).toBe(true);
    expect(used.has(QUEUE_SYSTEM)).toBe(true);
    expect(used.has(QUEUE_INTEGRATION)).toBe(true);
  });

  it('escalation has higher priority (lower number) than daily crons', () => {
    expect(JOB_PRIORITY[JOB.escalationEvaluate]).toBeLessThan(JOB_PRIORITY[JOB.predictiveDailyRisk]);
    expect(JOB_PRIORITY[JOB.escalationEvaluate]).toBeLessThan(JOB_PRIORITY[JOB.oeeDailyRollup]);
  });

  it('audit mirror runs last (highest priority number)', () => {
    const all = Object.values(JOB_PRIORITY);
    expect(JOB_PRIORITY[JOB.auditMirror]).toBe(Math.max(...all));
  });

  it('enterprise tenants get a priority bump on per-tenant fan-out', () => {
    const base = JOB_PRIORITY[JOB.pmGenerate];
    expect(tenantJobPriority(JOB.pmGenerate, 'enterprise')).toBeLessThan(base);
    expect(tenantJobPriority(JOB.pmGenerate, 'pro')).toBe(base);
    expect(tenantJobPriority(JOB.pmGenerate, 'free')).toBe(base);
    expect(tenantJobPriority(JOB.pmGenerate, undefined)).toBe(base);
  });

  it('priority bump never goes below 1', () => {
    // escalation base = 3; enterprise → 1 (not 0 or negative)
    expect(tenantJobPriority(JOB.escalationEvaluate, 'enterprise')).toBeGreaterThanOrEqual(1);
  });

  it('integration-jobs has a default rate limit; internal queues do not', () => {
    expect(queueRateLimit(QUEUE_INTEGRATION)).not.toBeNull();
    expect(queueRateLimit(QUEUE_MAINTENANCE)).toBeNull();
    expect(queueRateLimit(QUEUE_SYSTEM)).toBeNull();
  });

  it('integration-jobs rate limit is env-tunable', () => {
    process.env.SCHEDULER_INTEGRATION_RATE_MAX = '200';
    process.env.SCHEDULER_INTEGRATION_RATE_DURATION_MS = '500';
    const limit = queueRateLimit(QUEUE_INTEGRATION);
    expect(limit?.max).toBe(200);
    expect(limit?.duration).toBe(500);
    delete process.env.SCHEDULER_INTEGRATION_RATE_MAX;
    delete process.env.SCHEDULER_INTEGRATION_RATE_DURATION_MS;
  });
});
