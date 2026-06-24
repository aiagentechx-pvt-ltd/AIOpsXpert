# Observability Runbook

Owner: SRE / on-call. Last updated: 2026-05-21.

## What this covers

Prometheus metrics exposed by the MMS API, OpenTelemetry tracing + optional OTLP metrics export, alert rules, and a portable Grafana dashboard. **No backend lock-in** — every component talks OTel / OTLP / Prometheus open standards. Works equally with SigNoz, Grafana Cloud, self-hosted Grafana + Tempo, Jaeger, Honeycomb, Datadog (via otelcol), or any OTLP receiver.

## Backend choice (pick one, swap any time)

| Backend | Traces (OTLP) | Metrics | Notes |
| --- | --- | --- | --- |
| **SigNoz (self-hosted)** | `OTEL_EXPORTER_OTLP_ENDPOINT=http://signoz-otelcol:4318` | Set `OTEL_METRICS_ENABLED=true` for native OTLP push, OR keep Prometheus scrape via SigNoz's OpenMetrics receiver | Open-source, single-pane traces + metrics + logs |
| Grafana Cloud / self-hosted Grafana + Tempo | `OTEL_EXPORTER_OTLP_ENDPOINT=http://tempo:4318` | Prometheus scrape `/metrics` (default) | Most familiar dashboarding; portable JSON |
| Jaeger | `OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318` | Stays on Prometheus | Traces-only |
| Honeycomb / Datadog (via otelcol) | otelcol-contrib in front, forwards OTLP | Forwarded by otelcol | Vendor SaaS; same app config |

Toggle is one env var. The app code never references a vendor.

## Scrape endpoint

```
GET /metrics
```

- `@Public()` — bypasses tenant + permission guards.
- Restrict to the Prometheus scraper IP via network ACL or an upstream proxy. Do not expose to the internet.
- Default Node process metrics (memory, GC, event loop lag) are emitted alongside the industrial signals below.

## Metric catalog

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `mms_iot_ingestion_total` | Counter | `tenant`, `protocol` | IoT readings accepted into the ingestion pipeline. |
| `mms_inference_latency_seconds` | Histogram | `tenant`, `feature` | Latency of anomaly / prediction / AI feature paths. Buckets: 25ms–5s. |
| `mms_queue_backlog` | Gauge | `queue` | Current queue depth (event bus, sync queue, …). |
| `mms_dropped_messages_total` | Counter | `reason` | Messages dropped — DLQ, validation, expiry. Spikes indicate a producer/consumer mismatch. |
| `mms_device_heartbeat_loss` | Gauge | `device` | 1 = device missed its heartbeat window, 0 = healthy. |

The five signals above are the Phase 4 review §13 requirements. New industrial metrics go here so the dashboard stays the source of truth.

## Alert rules (PromQL)

Wire these into Alertmanager → PagerDuty. Severities below match our existing severity ladder.

### 1. P99 inference latency too high — **page on-call**

```promql
histogram_quantile(0.99,
  sum by (le, feature) (rate(mms_inference_latency_seconds_bucket[5m]))
) > 2
```

Firing means a single feature path is over 2 s at the 99th percentile. Most common cause is a slow LLM provider — check `tenant_ai_usage_log` and consider flipping the routing chain to a faster fallback.

### 2. Error rate above 0.5 % — **page on-call**

```promql
(
  sum(rate(http_requests_total{status=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m]))
) > 0.005
```

`http_requests_total` is provided by the default `prom-client` HTTP instrumentation. If it's not yet wired, replace with the equivalent from the Nest interceptor.

### 3. Device heartbeat loss above 5 % — **warn, do not page**

```promql
(
  sum(mms_device_heartbeat_loss) / count(mms_device_heartbeat_loss)
) > 0.05
```

A bulk heartbeat loss usually means a network outage on the edge, not an app problem. Check the customer's broker first.

## Grafana dashboard skeleton

Minimum viable dashboard JSON — drop into Grafana's import dialog and edit panel queries to taste.

```json
{
  "title": "MMS — Industrial Signals",
  "panels": [
    {
      "type": "graph",
      "title": "IoT ingestion rate (per tenant)",
      "targets": [{"expr": "sum by (tenant) (rate(mms_iot_ingestion_total[1m]))"}]
    },
    {
      "type": "graph",
      "title": "Inference latency p99 (per feature)",
      "targets": [{"expr": "histogram_quantile(0.99, sum by (le, feature) (rate(mms_inference_latency_seconds_bucket[5m])))"}]
    },
    {
      "type": "graph",
      "title": "Queue backlog",
      "targets": [{"expr": "mms_queue_backlog"}]
    },
    {
      "type": "graph",
      "title": "Dropped messages",
      "targets": [{"expr": "sum by (reason) (rate(mms_dropped_messages_total[5m]))"}]
    },
    {
      "type": "stat",
      "title": "Devices with heartbeat loss",
      "targets": [{"expr": "sum(mms_device_heartbeat_loss)"}]
    }
  ]
}
```

## How to add a new metric

1. Add the metric constructor + getter to [metrics.service.ts](../../apps/api/src/common/metrics/metrics.service.ts).
2. Inject `MetricsService` where you need to emit it. Avoid emitting from hot loops — pre-aggregate when possible.
3. Update this runbook (catalog + at least one panel + alert if needed).

## Scheduler metrics (BullMQ — Phase 1)

The scheduler emits a parallel set of metrics. Use these for queue health, not for business latency (which goes via `mms_inference_latency_seconds`).

| Metric | Type | Labels | Meaning |
| --- | --- | --- | --- |
| `mms_cron_lock_acquired_total` | Counter | `job` | Phase 0 PG advisory lock — won. Drops to 0 once a job migrates to BullMQ. |
| `mms_cron_lock_contended_total` | Counter | `job` | Phase 0 PG advisory lock — skipped because another replica had it. Non-zero in multi-replica = proof the lock is doing its job. |
| `mms_job_duration_seconds` | Histogram | `queue`, `job`, `status` | BullMQ job execution time. Buckets 0.1s–15 min. |
| `mms_job_failures_total` | Counter | `queue`, `job`, `reason` | Jobs that ended `failed` after exhausting retries. `reason` is bucketed: timeout, lock, connection, validation, app. |
| `mms_job_active` | Gauge | `queue` | Currently-executing jobs. Should be ≤ `concurrency × replicas`. |
| `mms_job_delayed` | Gauge | `queue` | Jobs waiting for their scheduled fire-time. Normal during low-activity hours; alert if growing unbounded. |

### Scheduler alerts (PromQL)

```promql
# Queue backlog growing — workers can't keep up
mms_queue_backlog{queue=~"maintenance-jobs|system-jobs"} > 100

# Failure rate above 5% for 10 min — page on-call
(
  sum by (queue) (rate(mms_job_failures_total[10m]))
  /
  sum by (queue) (rate(mms_job_duration_seconds_count[10m]))
) > 0.05

# Drift canary — no completion in 2× cron interval
absent_over_time(mms_job_duration_seconds_count{job="escalation.evaluate"}[10m])
```

### Scheduler panel snippets

```json
{
  "title": "MMS — Scheduler",
  "panels": [
    {"type": "graph", "title": "Job duration p95 by queue", "targets": [{"expr": "histogram_quantile(0.95, sum by (le, queue) (rate(mms_job_duration_seconds_bucket[5m])))"}]},
    {"type": "graph", "title": "Failures per 5 min", "targets": [{"expr": "sum by (queue, reason) (rate(mms_job_failures_total[5m]))"}]},
    {"type": "graph", "title": "Active jobs", "targets": [{"expr": "mms_job_active"}]},
    {"type": "graph", "title": "Delayed jobs", "targets": [{"expr": "mms_job_delayed"}]}
  ]
}
```

## Scheduler distributed tracing (Phase 2)

Every BullMQ job runs inside an OTel span named `bullmq.process` with these attributes:

```
messaging.system          = bullmq
messaging.destination.name = <queue>       (maintenance-jobs | system-jobs | integration-jobs)
messaging.operation        = process
mms.job.name               = <job name>    (e.g. pm.generate, escalation.evaluate)
mms.job.id                 = <job id>
mms.job.attempt            = <attempt index>
mms.tenant.id              = <tenantId>    (when the job is per-tenant; absent for dispatcher jobs)
```

Parent context: producers that enqueue jobs from an HTTP handler call `injectTraceContext()` from `apps/api/src/scheduler/tracing-helpers.ts` and add the carrier to `job.data`. The processor's `extractParentContext()` rebuilds the OTel context so the worker span links to the request span. Repeatable jobs (cron-fired) become trace roots — the right behaviour for cron observability.

Dependencies live behind dynamic `require` — if `@opentelemetry/api` isn't installed the worker still runs (spans become no-ops).

## Dashboard

Portable Grafana JSON: [grafana/scheduler-dashboard.json](grafana/scheduler-dashboard.json).

How to import:
- **Grafana / Grafana Cloud**: Dashboards → New → Import → upload JSON.
- **SigNoz**: dashboards support the same panel format; if importing fails, the queries are vendor-neutral PromQL and translate directly to SigNoz's metrics builder.
- The dashboard parameterises on a `${queue}` variable, so add new queues without editing JSON.

## Known gaps (deferred)

- HTTP request metrics aren't wired to `prom-client` yet — the Nest interceptor pattern from `apps/api/src/common/tracing/` is the closest analogue.
- Event-bus `queueBacklog` / `droppedMessages` need hooks inside `libs/event-bus`. The Gauge / Counter are ready; the producers aren't.
- Heartbeat-loss gauge needs the existing `SensorHeartbeatMonitor` to call `metrics.heartbeatLoss.set(...)` on each scan.
- Log correlation with trace IDs — Phase 3 once Pino is configured with the OTel log bridge.
