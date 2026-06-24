import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExchangeRateSyncService } from './exchange-rate-sync.service';
import { MetricsService } from '../common/metrics/metrics.service';

/**
 * Phase 0 hotfix verification: prove the distributed-lock pattern is wired
 * correctly on the simplest cron in the codebase. The same shape applies to
 * admin / escalation / oee / predictive — those tests would be carbon copies,
 * so we test the pattern once here and rely on type-checking for the rest.
 */
describe('ExchangeRateSyncService — multi-replica lock', () => {
  let metrics: MetricsService;

  beforeEach(() => {
    metrics = new MetricsService();
  });

  it('acquires the lock, runs the work, releases on success, and increments mms_cron_lock_acquired_total', async () => {
    const releaseLock = vi.fn().mockResolvedValue(undefined);
    const handle = { queryRunner: {} as never, lockId: 1 };
    const lockService = {
      tryAcquireLock: vi.fn().mockResolvedValue(handle),
      releaseLock,
    } as never;

    const svc = new ExchangeRateSyncService(lockService, metrics);
    await svc.syncRatesFromOpenExchangeRates();

    expect(releaseLock).toHaveBeenCalledTimes(1);
    expect(releaseLock).toHaveBeenCalledWith(handle);
    const out = await metrics.metrics();
    expect(out).toMatch(/mms_cron_lock_acquired_total\{[^}]*job="fx-sync"[^}]*\} 1/);
    expect(out).not.toMatch(/mms_cron_lock_contended_total\{[^}]*job="fx-sync"[^}]*\} 1/);
  });

  it('skips work on lock contention and increments mms_cron_lock_contended_total', async () => {
    const releaseLock = vi.fn();
    const lockService = {
      tryAcquireLock: vi.fn().mockResolvedValue(null), // contended
      releaseLock,
    } as never;

    const svc = new ExchangeRateSyncService(lockService, metrics);
    await svc.syncRatesFromOpenExchangeRates();

    expect(releaseLock).not.toHaveBeenCalled();
    const out = await metrics.metrics();
    expect(out).toMatch(/mms_cron_lock_contended_total\{[^}]*job="fx-sync"[^}]*\} 1/);
  });

  it('releases the lock even when the inner work throws', async () => {
    const releaseLock = vi.fn().mockResolvedValue(undefined);
    const handle = { queryRunner: {} as never, lockId: 1 };
    const lockService = {
      tryAcquireLock: vi.fn().mockResolvedValue(handle),
      releaseLock,
    } as never;

    const svc = new ExchangeRateSyncService(lockService, metrics);
    // Force the inner block to throw by spying on the logger and making one method blow up.
    (svc as unknown as { logger: { log: () => never } }).logger = {
      log: () => {
        throw new Error('boom');
      },
    } as never;

    await svc.syncRatesFromOpenExchangeRates();

    expect(releaseLock).toHaveBeenCalledTimes(1);
    expect(releaseLock).toHaveBeenCalledWith(handle);
  });

  it('two parallel invocations against a real (in-process) tryAcquireLock semantic: one runs, one skips', async () => {
    let held = false;
    const lockService = {
      tryAcquireLock: vi.fn(async () => {
        if (held) return null;
        held = true;
        return { queryRunner: {} as never, lockId: 1 };
      }),
      releaseLock: vi.fn(async () => {
        held = false;
      }),
    } as never;

    const svc = new ExchangeRateSyncService(lockService, metrics);
    await Promise.all([
      svc.syncRatesFromOpenExchangeRates(),
      svc.syncRatesFromOpenExchangeRates(),
    ]);

    const out = await metrics.metrics();
    expect(out).toMatch(/mms_cron_lock_acquired_total\{[^}]*job="fx-sync"[^}]*\} 1/);
    expect(out).toMatch(/mms_cron_lock_contended_total\{[^}]*job="fx-sync"[^}]*\} 1/);
  });
});
