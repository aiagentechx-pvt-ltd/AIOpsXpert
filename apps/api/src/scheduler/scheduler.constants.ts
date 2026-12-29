/**
 * Single source of truth for queue + job-name identifiers used by BullMQ.
 *
 * Two queues only. Job-name routing inside each queue keeps the worker pool
 * config, observability, and rate-limit config simple. Adding a new cron is
 * a new entry here + a new processor branch — not a new queue.
 */

export const QUEUE_MAINTENANCE = 'maintenance-jobs';
export const QUEUE_SYSTEM = 'system-jobs';
export const QUEUE_INTEGRATION = 'integration-jobs'; // reserved for Phase 3 (webhooks, notification fanout)

export const QUEUES = [QUEUE_MAINTENANCE, QUEUE_SYSTEM, QUEUE_INTEGRATION] as const;
export type QueueName = (typeof QUEUES)[number];

export const JOB = {
  pmGenerate: 'pm.generate',
  pmGenerateForTenant: 'pm.generate-for-tenant',
  calibrationGenerateWo: 'calibration.generate-wo',
  calibrationGenerateForTenant: 'calibration.generate-for-tenant',
  predictiveDailyRisk: 'predictive.daily-risk',
  predictiveDailyRiskForTenant: 'predictive.daily-risk-for-tenant',
  assetHealthDaily: 'asset-health.daily',
  assetHealthDailyForTenant: 'asset-health.daily-for-tenant',
  oeeDailyRollup: 'oee.daily-rollup',
  escalationEvaluate: 'escalation.evaluate',
  adminHealthScore: 'admin.health-score',
  fxSync: 'fx.sync',
  auditMirror: 'audit.mirror',
  notificationSend: 'notification.send',
  escalationNotify: 'escalation.notify',
} as const;

export type JobName = (typeof JOB)[keyof typeof JOB];

/**
 * Maps each job-name to its host queue. The processor uses this to filter
 * incoming jobs; the bootstrap uses it to register the right repeatable on
 * the right queue.
 */
export const JOB_TO_QUEUE: Record<JobName, QueueName> = {
  [JOB.pmGenerate]: QUEUE_MAINTENANCE,
  [JOB.pmGenerateForTenant]: QUEUE_MAINTENANCE,
  [JOB.calibrationGenerateWo]: QUEUE_MAINTENANCE,
  [JOB.calibrationGenerateForTenant]: QUEUE_MAINTENANCE,
  [JOB.predictiveDailyRisk]: QUEUE_MAINTENANCE,
  [JOB.predictiveDailyRiskForTenant]: QUEUE_MAINTENANCE,
  [JOB.assetHealthDaily]: QUEUE_MAINTENANCE,
  [JOB.assetHealthDailyForTenant]: QUEUE_MAINTENANCE,
  [JOB.oeeDailyRollup]: QUEUE_MAINTENANCE,
  [JOB.escalationEvaluate]: QUEUE_MAINTENANCE,
  [JOB.adminHealthScore]: QUEUE_SYSTEM,
  [JOB.fxSync]: QUEUE_SYSTEM,
  [JOB.auditMirror]: QUEUE_SYSTEM,
  [JOB.notificationSend]: QUEUE_INTEGRATION,
  [JOB.escalationNotify]: QUEUE_INTEGRATION,
};

/**
 * Repeatable cron expressions. Match the legacy `@Cron` cadences exactly so
 * shadow-run output diffs are meaningful during cutover.
 *
 * Partial: only cron-scheduled jobs have entries. Dispatcher-side and bridge-
 * side jobs (`pmGenerateForTenant`, `notificationSend`, `escalationNotify`)
 * are enqueued ad-hoc and don't appear here.
 */
export const JOB_CRON: Partial<Record<JobName, string>> = {
  [JOB.pmGenerate]: '0 * * * *', // hourly
  [JOB.calibrationGenerateWo]: '0 0 * * *', // midnight
  [JOB.predictiveDailyRisk]: '0 0 * * *', // midnight
  [JOB.oeeDailyRollup]: '0 0 * * *', // midnight
  [JOB.escalationEvaluate]: '*/5 * * * *', // every 5 min
  [JOB.adminHealthScore]: '0 1 * * *', // 01:00
  [JOB.assetHealthDaily]: '0 2 * * *', // 02:00
  [JOB.fxSync]: '0 0 * * *', // midnight
  [JOB.auditMirror]: '15 0 * * *', // 00:15 — runs after the others have completed
};

/**
 * Default priority per job. BullMQ uses LOWER number = higher priority
 * (1 = run first, 10 = run last). Escalation is bumped because SLA breaches
 * are time-critical. Range 1–10 leaves headroom for future tiers.
 */
export const JOB_PRIORITY: Record<JobName, number> = {
  [JOB.escalationEvaluate]: 3,
  [JOB.pmGenerate]: 5,
  [JOB.pmGenerateForTenant]: 5,
  [JOB.calibrationGenerateWo]: 5,
  [JOB.calibrationGenerateForTenant]: 5,
  [JOB.predictiveDailyRisk]: 7,
  [JOB.predictiveDailyRiskForTenant]: 7,
  [JOB.assetHealthDaily]: 7,
  [JOB.assetHealthDailyForTenant]: 7,
  [JOB.oeeDailyRollup]: 7,
  [JOB.adminHealthScore]: 8,
  [JOB.fxSync]: 8,
  [JOB.auditMirror]: 9,
  [JOB.notificationSend]: 4,
  [JOB.escalationNotify]: 3,
};

/**
 * For per-tenant fan-out dispatch: enterprise tenants get bumped above the
 * default. Pass this priority to `queue.add(jobName, data, { priority })`
 * when the dispatcher enqueues a per-tenant child job.
 */
export function tenantJobPriority(jobName: JobName, tenantTier: 'enterprise' | 'pro' | 'free' | undefined): number {
  const base = JOB_PRIORITY[jobName];
  if (tenantTier === 'enterprise') return Math.max(1, base - 2);
  return base;
}

/**
 * Per-queue rate limit. Maintenance + system queues are NOT rate-limited
 * (they're internal). `integration-jobs` (reserved for Phase 3 — outbound
 * webhooks, third-party API calls) MUST be limited per the vendor's published
 * rate cap. Tunable via env so ops can adjust without a deploy.
 *
 * Format: { max: jobs, duration: ms }. Returns null = no limit.
 */
export interface QueueRateLimit {
  max: number;
  duration: number;
}

export function queueRateLimit(queueName: QueueName): QueueRateLimit | null {
  if (queueName === QUEUE_INTEGRATION) {
    return {
      max: Number(process.env.SCHEDULER_INTEGRATION_RATE_MAX ?? 80),
      duration: Number(process.env.SCHEDULER_INTEGRATION_RATE_DURATION_MS ?? 1000),
    };
  }
  return null;
}

/**
 * Per-job retry policy. Escalation is single-attempt because a missed cycle
 * is recoverable (next 5-min slot picks up overdue tasks); maintenance crons
 * get 3 exponential retries.
 */
export const JOB_RETRY: Record<JobName, { attempts: number; backoffDelayMs: number }> = {
  [JOB.pmGenerate]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.pmGenerateForTenant]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.calibrationGenerateWo]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.calibrationGenerateForTenant]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.predictiveDailyRisk]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.predictiveDailyRiskForTenant]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.assetHealthDaily]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.assetHealthDailyForTenant]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.oeeDailyRollup]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.escalationEvaluate]: { attempts: 1, backoffDelayMs: 0 },
  [JOB.adminHealthScore]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.fxSync]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.auditMirror]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.notificationSend]: { attempts: 3, backoffDelayMs: 30_000 },
  [JOB.escalationNotify]: { attempts: 3, backoffDelayMs: 30_000 },
};

/**
 * Feature-flag env var name per cron-scheduled job. When set to `'bull'`,
 * the legacy `@Cron` handler in the corresponding service early-returns so
 * only the BullMQ processor runs.
 *
 * Partial: only jobs with a legacy `@Cron` counterpart are in this map.
 * Dispatcher / bridge jobs (`pmGenerateForTenant`, `notificationSend`,
 * `escalationNotify`) don't have a legacy path, so no flag needed.
 */
export const JOB_DRIVER_ENV: Partial<Record<JobName, string>> = {
  [JOB.pmGenerate]: 'SCHEDULER_PM_DRIVER',
  [JOB.calibrationGenerateWo]: 'SCHEDULER_CALIBRATION_DRIVER',
  [JOB.predictiveDailyRisk]: 'SCHEDULER_PREDICTIVE_DRIVER',
  [JOB.assetHealthDaily]: 'SCHEDULER_ASSET_HEALTH_DRIVER',
  [JOB.oeeDailyRollup]: 'SCHEDULER_OEE_DRIVER',
  [JOB.escalationEvaluate]: 'SCHEDULER_ESCALATION_DRIVER',
  [JOB.adminHealthScore]: 'SCHEDULER_ADMIN_DRIVER',
  [JOB.fxSync]: 'SCHEDULER_FX_DRIVER',
  [JOB.auditMirror]: 'SCHEDULER_AUDIT_MIRROR_DRIVER',
};

/**
 * Returns true when the legacy @Cron handler should skip (BullMQ owns it).
 * Non-cron jobs (dispatcher/bridge) have no flag → always false.
 */
export function isBullDriver(jobName: JobName): boolean {
  const env = JOB_DRIVER_ENV[jobName];
  if (!env) return false;
  return process.env[env] === 'bull';
}

/**
 * Scheduler role gates whether this pod registers schedulers and/or runs workers.
 *   - `api`: registers schedulers, no workers. HTTP-only pods.
 *   - `worker`: runs workers, never registers schedulers. Worker-only pods.
 *   - `all` (default): both — for local dev / docker-compose.
 *
 * Worker-only pods MUST NOT register schedulers (double-bootstrap risk per
 * the DR runbook).
 */
export function schedulerRole(): 'api' | 'worker' | 'all' {
  const v = (process.env.SCHEDULER_ROLE ?? 'all').toLowerCase();
  if (v === 'api' || v === 'worker') return v;
  return 'all';
}
