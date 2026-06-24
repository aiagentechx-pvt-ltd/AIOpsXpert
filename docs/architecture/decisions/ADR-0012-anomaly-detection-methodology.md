# ADR-0012 — Anomaly Detection: Shift-Aware, State-Clustered, Robust Statistics

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** All anomaly detection on industrial telemetry (vibration, current, temperature, pressure, flow, voltage, et al.)
- **Related:** [ADR-0011](ADR-0011-shared-population-prior-ml-models.md), [ADR-0013](ADR-0013-asset-health-score.md), [ADR-0014](ADR-0014-ml-training-pipeline.md), [project_anomaly_detection_design](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/project_anomaly_detection_design.md)

---

## Context

The naïve approach to anomaly detection on sensor data — "rolling 7-day mean ± 3σ, alert if outside" — is wrong for industrial telemetry. It will ship to production, generate hundreds of false positives per day per asset, and be turned off within a week. The reasons are structural, not a parameter-tuning problem.

1. **Factories have shifts and weekends.** A sensor at 0 kW on Sunday morning is not anomalous; it is the shutdown cluster being normal.
2. **Distributions are not Gaussian.** Vibration is skewed, current is bimodal (off / on), pressure has long tails. The 3σ rule assumes normality that does not exist.
3. **Operating states matter.** A pump idling at 30 °C and a pump running at 75 °C have completely different baselines. Treating them as one distribution guarantees false positives.
4. **Maintenance changes baselines.** Post-PM behaviour is different from pre-PM behaviour. Scoring post-PM data against a pre-PM baseline is wrong.
5. **Fixed windows are arbitrary.** A 7-day window is wrong for a metric that drifts hourly (vibration during ramp-up) and wrong for one that drifts seasonally (ambient temperature).

## Decision

Anomaly detection uses **five techniques in combination.** None alone is sufficient; the combination is the architecture.

### 1. Operating-state clustering

Sensor readings for each asset are clustered into operating regimes — typically `idle`, `low-load`, `high-load`, `shutdown`, `transition` — using HDBSCAN on a feature vector (current, vibration RMS, temperature, etc.). Each cluster has its own baseline.

- Cluster centroids and membership probabilities stored in `asset_operating_state`.
- Reclustering runs weekly or when a `drift_event` indicates a regime change.
- Readings in a `transition` cluster are excluded from anomaly scoring (they will be noisy by definition).

### 2. Shift-aware composite-key baselines

Baselines are stored per `(asset_id, reading_type, shift_id, day_type)` with `day_type ∈ { weekday, weekend, holiday, planned_shutdown }`.

When data is sparse for a fine-grained key, the engine falls back to broader keys (`(asset_id, reading_type, *, weekday)`, then `(asset_id, reading_type, *, *)`, then `(asset_class, reading_type, *, *)` from the population prior in [ADR-0011](ADR-0011-shared-population-prior-ml-models.md)).

Storage: `asset_baseline` table.

### 3. EWMA, not fixed windows

Baselines update via **exponentially-weighted moving statistics**. No hard window cutoff.

- Decay factor per metric: vibration fast (~hours), ambient temperature slow (~days).
- Stored in the feature store: Redis sorted sets for live values, PostgreSQL snapshot every 5 minutes for durability.
- A reading from 10 days ago still contributes — just with exponentially less weight.

### 4. Event-triggered baseline reset

Baselines reset (or branch) on documented events from the event bus:

- `pm.completed` → reset baselines for the affected asset. Post-maintenance behaviour must not be scored against pre-maintenance norm.
- `downtime.resolved` → reset baselines.
- `asset.transferred` → reset baselines (new environment, new operating conditions).
- `production_run.started` → mark the boundary but do **not** reset (so we capture cross-run trends).

Reset = clear the Redis EWMA accumulator, recompute initial values from the next ~1000 readings, mark `asset_baseline.last_reset_at`.

### 5. Per-metric detector selection from distribution profile

On first ~1000 readings per `(asset, reading_type)`, the engine profiles the distribution (skewness, kurtosis, Shapiro-Wilk test for normality, Hartigan dip test for unimodality) and picks one of four detectors:

| Distribution shape | Detector | Threshold |
| --- | --- | --- |
| Approximately normal | Robust z-score: `(x - median) / (1.4826 × MAD)` | `\|z\| > 3.5` |
| Skewed (\|skew\| > 1) | Log-transform then robust z | `\|z\| > 3.5` |
| Bimodal (dip test rejects unimodal) | Operating-state cluster + per-cluster percentile | `> 99th` or `< 1st` |
| Long-tailed (kurtosis > 5) | Percentile-only | `> 99.5th` or `< 0.5th` |

Choice persisted in `detector_config`. Revisited weekly; if distribution shape changes (e.g., a new operating mode introduced), the detector is reselected and a `detector_changed` audit event is emitted.

### Hard rule — never plain 3σ on raw industrial data

Pure mean ± 3σ on raw sensor readings is banned. The architecture refuses it because it produces operationally useless alert volumes.

**MAD** (Median Absolute Deviation) or **percentiles** are the floor — Gaussian-assumption methods are only ever applied after a transformation that justifies them.

### Anomaly score normalisation

All four detectors emit a score in `[0, 1]` representing "how anomalous." This normalisation lets downstream consumers (Asset Health Score per [ADR-0013](ADR-0013-asset-health-score.md), alerting) treat outputs uniformly.

### Persistence

- `asset_operating_state` — cluster centroids and metadata
- `asset_baseline` — composite-key baselines with EWMA state
- `detector_config` — per-metric detector choice and parameters
- `anomaly_event` — append-only ledger of detected anomalies with score, contributing readings, operating state, baseline used
- `drift_event` — when KS-tested distribution diverges (see [ADR-0014](ADR-0014-ml-training-pipeline.md))

## Alternatives considered

- **Plain rolling 3σ / z-score.** Ships in a day, generates 100× more false positives than true positives. Rejected.
- **Isolation Forest only.** Black-box, expensive to retrain, no operating-state awareness. Acceptable as a sub-detector inside a richer pipeline; not the primary mechanism.
- **LSTM / Transformer time-series models for everything.** Heavy training cost, opaque to operators (violates [ADR-0013](ADR-0013-asset-health-score.md) explainability principle), excessive for vibration and current. Reserved for a small number of complex assets where the simpler stack underperforms.
- **Vendor anomaly detection service.** Black box, no operating-state model, expensive at sensor volume, data-residency concerns. Rejected.

## Consequences

**Positive**
- Operationally useful alert volumes from day one.
- Explainable: every alert points to "operating state X, baseline derived from shift Y on day type Z, robust-z = 4.2."
- Handles non-Gaussian distributions correctly.
- Respects maintenance events instead of fighting them.
- Cold-start handled by falling back to the population prior.

**Negative / Costs**
- More moving parts than a single z-score check. Five subsystems must work together.
- HDBSCAN clustering is non-trivial to operate at scale; we accept the cost.
- Per-metric detector selection adds a profiling pass on first-time data.

## Enforcement

- Code review: a PR adding a "3σ" or "z > 3" check on raw sensor data is rejected unless it routes through `AnomalyEngine` which applies the architecture.
- Alert health metric: false-positive rate per asset per week is tracked; sustained > 1 FP/week triggers detector review.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised anomaly-detection methodology as ADR. |
