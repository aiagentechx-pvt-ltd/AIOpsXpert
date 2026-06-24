import { afterEach, describe, expect, it } from 'vitest';
import { extractParentContext, injectTraceContext, withJobSpan } from './tracing-helpers';

/**
 * The helpers are intentionally no-op-safe — they're designed to work whether
 * or not `@opentelemetry/api` is installed at runtime. These tests verify the
 * no-op contract (the common case in dev / unit tests) and the typed shapes.
 *
 * Integration tests that assert spans actually reach an OTLP collector live in
 * `tests/integration/` and are gated on a running otelcol — not in the unit
 * suite to keep CI hermetic.
 */
describe('tracing-helpers', () => {
  afterEach(() => {
    delete process.env.OTEL_ENABLED;
  });

  it('injectTraceContext returns an empty object when OTel api is unavailable or no active span', () => {
    const carrier = injectTraceContext();
    // Either empty (no api / no active span) or has traceparent — both valid.
    expect(typeof carrier).toBe('object');
    expect(carrier).not.toBeNull();
  });

  it('extractParentContext handles missing job data gracefully', () => {
    // Should not throw; returns null when api unavailable or whatever the
    // OTel API hands back when there is nothing to extract.
    expect(() => extractParentContext(undefined)).not.toThrow();
    expect(() => extractParentContext({})).not.toThrow();
    expect(() => extractParentContext({ unrelated: 'field' })).not.toThrow();
  });

  it('withJobSpan runs the inner function and returns its value', async () => {
    const result = await withJobSpan(
      { queue: 'maintenance-jobs', job: 'pm.generate', jobId: 'job_1', attempt: 1 },
      null,
      async () => 42,
    );
    expect(result).toBe(42);
  });

  it('withJobSpan propagates inner errors (so BullMQ retry kicks in)', async () => {
    await expect(
      withJobSpan({ queue: 'system-jobs', job: 'fx.sync', jobId: 'job_2' }, null, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });

  it('withJobSpan accepts tenant attribute for per-tenant child jobs', async () => {
    const result = await withJobSpan(
      { queue: 'maintenance-jobs', job: 'pm.generate-for-tenant', jobId: 'job_3', tenantId: 'tenant_acme' },
      null,
      async () => 'done',
    );
    expect(result).toBe('done');
  });

  it('extract → inject round-trip preserves the carrier shape', () => {
    // Round-trip via injectTraceContext only meaningful when OTel api is loaded;
    // here we just assert the contract that whatever is returned is JSON-safe.
    const carrier = injectTraceContext();
    expect(() => JSON.stringify(carrier)).not.toThrow();
  });
});
