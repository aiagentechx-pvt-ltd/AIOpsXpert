/**
 * OTel tracing helpers for BullMQ scheduler processors.
 *
 * Two responsibilities:
 *   1. `extractParentContext(jobData)` — read W3C traceparent from job payload
 *      and rehydrate an OTel context so the worker span links to the producer
 *      span that originally enqueued the job.
 *   2. `withJobSpan(name, ctx, attrs, fn)` — wrap a processor body in a span,
 *      record exceptions, mark error status. Generic over the return type.
 *
 * VENDOR NEUTRALITY: only uses `@opentelemetry/api` (the spec interface,
 * no SDK). Works against any OTLP backend — SigNoz, Tempo, Jaeger, Honeycomb,
 * Datadog (via otelcol). If `@opentelemetry/api` isn't installed, the helpers
 * degrade to no-ops so the worker still runs.
 *
 * Why job-level spans vs auto-instrumentation: BullMQ has no upstream
 * auto-instrumentation (yet). Manual span lifecycle gives us cleaner queue
 * + job-name attributes and an explicit parent-context bridge across the
 * Redis hop.
 */

// Use a typed dynamic import. The OTel API package is stable; if it's not
// installed we fall back to a stub.
type OtelApi = typeof import('@opentelemetry/api');

let otel: OtelApi | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  otel = require('@opentelemetry/api') as OtelApi;
} catch {
  otel = null;
}

const TRACE_HEADER = 'traceparent';
const TRACESTATE_HEADER = 'tracestate';

export interface JobTraceCarrier {
  traceparent?: string;
  tracestate?: string;
}

/**
 * Inject the current OTel context into a job-data carrier. Call this on the
 * producer side (e.g. an HTTP handler that adds a one-shot job via
 * `queue.add(jobName, { ...data, ...carrier })`). The scheduler's repeatable
 * jobs cannot carry per-fire trace context (they're created by Redis); their
 * spans become roots, which is what you want anyway for cron observability.
 */
export function injectTraceContext(): JobTraceCarrier {
  if (!otel) return {};
  const carrier: JobTraceCarrier = {};
  otel.propagation.inject(otel.context.active(), carrier, {
    set(target, key, value) {
      (target as Record<string, string>)[key] = String(value);
    },
  });
  return carrier;
}

/**
 * Extract a parent OTel context from a job-data carrier produced by
 * `injectTraceContext`. Returns the active context unchanged when carrier
 * has no trace headers — safe for repeatable jobs.
 */
export function extractParentContext(jobData: unknown): unknown {
  if (!otel) return null;
  const data = (jobData ?? {}) as Record<string, unknown>;
  const carrier: Record<string, string> = {};
  if (typeof data[TRACE_HEADER] === 'string') carrier[TRACE_HEADER] = data[TRACE_HEADER] as string;
  if (typeof data[TRACESTATE_HEADER] === 'string') carrier[TRACESTATE_HEADER] = data[TRACESTATE_HEADER] as string;
  return otel.propagation.extract(otel.context.active(), carrier, {
    get(target, key) {
      return (target as Record<string, string>)[key];
    },
    keys(target) {
      return Object.keys(target as Record<string, string>);
    },
  });
}

export interface JobSpanAttributes {
  queue: string;
  job: string;
  jobId?: string;
  attempt?: number;
  tenantId?: string;
}

/**
 * Run `fn` inside an OTel span named `bullmq.process` with the given
 * attributes and the (optional) parent context. Records exceptions; marks
 * span status as ERROR on throw. Returns whatever `fn` returns.
 *
 * Falls back to running `fn` directly if `@opentelemetry/api` isn't
 * installed — the worker doesn't depend on tracing being wired.
 */
export async function withJobSpan<T>(
  attrs: JobSpanAttributes,
  parentCtx: unknown,
  fn: () => Promise<T>,
): Promise<T> {
  if (!otel) return fn();
  const tracer = otel.trace.getTracer('mms-scheduler');
  return otel.context.with(parentCtx as never, async () => {
    return tracer.startActiveSpan(
      'bullmq.process',
      {
        attributes: {
          'messaging.system': 'bullmq',
          'messaging.destination.name': attrs.queue,
          'messaging.operation': 'process',
          'mms.job.name': attrs.job,
          'mms.job.id': attrs.jobId,
          'mms.job.attempt': attrs.attempt,
          'mms.tenant.id': attrs.tenantId,
        },
      },
      async (span) => {
        try {
          const result = await fn();
          span.setStatus({ code: otel!.SpanStatusCode.OK });
          return result;
        } catch (err) {
          span.recordException(err as Error);
          span.setStatus({
            code: otel!.SpanStatusCode.ERROR,
            message: (err as Error).message,
          });
          throw err;
        } finally {
          span.end();
        }
      },
    );
  });
}
