# ADR-0014 — ML Training Pipeline: Streaming Features + Event-Triggered Reset + Drift Detection

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** All ML feature computation and model retraining for industrial telemetry
- **Related:** [ADR-0011](ADR-0011-shared-population-prior-ml-models.md), [ADR-0012](ADR-0012-anomaly-detection-methodology.md), [project_ml_training_pipeline](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/project_ml_training_pipeline.md)

---

## Context

The natural temptation is to run a nightly cron: "retrain every model at 2am." For industrial telemetry this is wrong.

- **Drift can happen hourly.** A compressor drifting during ramp-up at 9 am does not get acted on until 2 am the next day. By then it has run for 17 hours past the drift point.
- **Maintenance events invalidate baselines immediately.** PM completion at 11 am should reset baselines instantly, not wait 24 hours.
- **Features computed synchronously at inference time are too slow.** Anomaly checks need to fire within seconds, not after a 30-second feature query.

A single cadence — whether nightly batch or real-time only — misses the trade-offs. Different signals demand different cadences.

## Decision

ML feature computation and retraining run on **three independent cadences**, each correct for its purpose.

### Layer 1 — Streaming features (continuous)

A Kafka consumer (or NestJS Kafka subscriber module) materialises rolling statistics in near-real time:

- EWMA (exponentially weighted moving average)
- `last_5min_max`, `last_5min_min`
- `rolling_var` (variance) per chosen window
- `last_hour_p95`, `last_hour_p99`

per `(asset_id, reading_type, operating_state)`.

**Feature store:**
- **Live values** — Redis sorted sets (sub-millisecond access).
- **Durable snapshots** — PostgreSQL `feature_snapshot` table every 5 minutes (recoverable after Redis restart).

No retraining at this layer; features are always fresh. Inference reads from the feature store, never recomputes.

Implementation choice:
- **Option A (preferred):** Python sidecar (`services/feature-pipeline/`) consuming the event bus.
- **Option B:** NestJS Kafka consumer module if Python sidecar deployment is undesired for a pilot.

### Layer 2 — Event-triggered baseline reset (within seconds)

A subscriber on the event bus listens for documented maintenance / lifecycle events and resets affected baselines:

| Event | Action |
| --- | --- |
| `pm.completed` | Reset baselines for the affected asset |
| `downtime.resolved` | Reset baselines (post-repair behaviour differs from pre-failure) |
| `asset.transferred` | Reset baselines (new environment, new operating profile) |
| `production_run.started` | Mark the transition boundary; do NOT reset (capture cross-run trends) |
| `calibration.completed` | Reset baselines for the calibrated sensor only |

**Reset operation:**
1. Clear Redis EWMA accumulator for the (asset, reading_type) key.
2. Recompute from the next ~1000 readings (cold-start with population prior in the meantime).
3. Write a `baseline_reset_event` audit row with the triggering event, before/after baseline summary.

Latency target: within 60 seconds of the trigger event. Tracked as an SLO.

### Layer 3 — Drift detection (hourly) + weekly full retrain

**Hourly:** Kolmogorov-Smirnov (KS) test between the last hour's distribution and the current baseline distribution. Where `p < 0.01`:

- Mark `drift_event` (timestamp, asset_id, reading_type, KS statistic, p-value, action_taken).
- Alert ops via the standard notification path.
- Queue a retrain candidate for the affected `(asset_class, reading_type)`.

**Weekly:** Retrain only the **global population model** (per [ADR-0011](ADR-0011-shared-population-prior-ml-models.md)). Per-asset baselines update continuously via Layer 1; no per-asset batch retrain needed.

Weekly retraining is deterministic and idempotent: same data, same hyperparameters → same artefact hash.

### Inference path

```text
Sensor reading
  → Layer 1 streaming consumer updates EWMA, rolling stats
  → Anomaly engine reads features from Redis (no compute at request time)
  → Detector (per ADR-0012) emits anomaly score
  → Result written to anomaly_event ledger
  → Asset health snapshot updated (per ADR-0013)
```

Every step is < 100 ms p95.

### Strict prohibitions

- **No per-tenant nightly retraining.** Repeats the [ADR-0011](ADR-0011-shared-population-prior-ml-models.md) failure mode.
- **No synchronous feature computation at inference time.** Inference reads from the feature store.
- **No baselines that have not been reset after a relevant maintenance event.** A baseline older than its last applicable maintenance event is invalid and must be reset before scoring resumes.
- **No silent retraining failures.** Every retrain produces an artefact entry in MLflow with a build hash; a missing artefact triggers an alert.

### Operational checklist for any ML pipeline change

- [ ] Streaming features updating in Redis (visible in monitoring)?
- [ ] Event bus subscribers responding to `pm.completed` within 60s? Verified by integration test.
- [ ] Drift detection scheduled hourly? Alerts wire to PagerDuty?
- [ ] Weekly full retrain produces a rollback-able MLflow artefact?
- [ ] No per-tenant artefacts produced?

### Failure modes and degradation

- **Redis down:** read fall-back to most recent `feature_snapshot` from PostgreSQL. Anomaly scoring continues with stale features; emit a `degraded_features` operational event.
- **Kafka lag:** if streaming layer falls behind > 5 min, suppress anomaly scoring (data is stale) and alert ops. Better to under-alert than to alert on stale baselines.
- **Drift detector unavailable:** scoring continues; weekly retrain triggers on schedule anyway. Drift backfill possible from `feature_snapshot`.

## Alternatives considered

- **Nightly-only batch retraining.** Misses drift, misses maintenance resets, ships in production with confidence built on stale baselines. Rejected.
- **Pure streaming (no weekly retrain).** Population model can never improve because no batch step ever sees the full history. Rejected.
- **Tenant-scheduled retrains via cron rows.** Multi-tenant scheduling complexity for no benefit; population model is shared by [ADR-0011](ADR-0011-shared-population-prior-ml-models.md). Rejected.
- **Compute features at inference time.** Sub-second SLA impossible at sensor volume. Rejected.

## Consequences

**Positive**
- Fresh features at all times; inference is fast.
- Maintenance events properly reset baselines within 60 seconds.
- Drift is detected within an hour, not a day.
- Weekly retrain handles slow population-level evolution.
- Each cadence is independently rollback-able.

**Negative / Costs**
- Three subsystems to operate. Mitigation: each has a runbook and an SLO.
- Python sidecar adds a deployment artefact (or a NestJS Kafka consumer adds module complexity).
- Drift detection at scale needs careful sampling so it does not become a database hot-spot.

## Enforcement

- Code review: any feature pipeline change must include monitoring evidence (Grafana panel screenshot).
- SLO: event-triggered reset latency p99 < 60s. Tracked and alerted.
- SLO: streaming feature freshness p99 < 30s.
- Weekly retrain build must produce a deterministic artefact hash; non-deterministic builds are a defect.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised three-layer ML training pipeline as ADR. |
