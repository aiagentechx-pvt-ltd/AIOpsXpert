# ADR-0013 — Asset Health Score: Composable + Explainable Formula

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** The 0-100 Asset Health Score surfaced on dashboards, mobile, and asset detail pages
- **Related:** [ADR-0011](ADR-0011-shared-population-prior-ml-models.md), [ADR-0012](ADR-0012-anomaly-detection-methodology.md), [project_asset_health_score](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/project_asset_health_score.md)

---

## Context

A health score is a powerful UI primitive: one number that summarises asset condition. But the implementation choice — opaque ML regressor vs. explainable composite — determines whether operators trust it.

Opaque ML scoring fails because:

1. **Operators ignore numbers they cannot reason about.** A score of "67 / 100" with no explanation is worse than no score; operators dismiss it as "the computer thinks something."
2. **SOC 2 and ISO 27001 require explainability for automated decisions** that affect operations. A black-box health score that triggers WO creation cannot pass audit.
3. **Debuggability.** When the score is wrong, an ML regressor offers no path to fix it. A composite formula has one component to inspect.
4. **Tenant customisation.** Different industries weight different signals (pharma weights calibration; foundry weights temperature). A formula has named weights; an opaque model does not.

## Decision

### Top-level formula is human-readable arithmetic

Asset Health Score is computed as a deterministic weighted sum of named components:

```
health = 100
  − vibration_anomaly_penalty    (max 30)   // from AnomalyEngine
  − overdue_pm_penalty           (max 20)   // from PM scheduler
  − calibration_overdue_penalty  (max 15)   // from calibration module
  − recent_downtime_penalty      (max 15)   // from downtime_record
  − drift_detected_penalty       (max 10)   // from drift_event
  − temperature_excursion_penalty (max 10)  // from operating-range checks
```

The defaults sum to 100; the formula clamps at `[0, 100]`. Component weights are version-controlled in code; changes require a migration + version bump.

### Per-tenant weight overrides

Tenants may override the maxima in the `health_score_weights` table. A pharma tenant might weight `calibration_overdue_penalty` to 30 and `vibration_anomaly_penalty` to 15; a foundry might do the opposite.

Override constraints:
- Components are immutable. Tenants cannot invent new components; only adjust weights of existing ones.
- Weight maxima must sum to 100. The engine refuses an invalid configuration.
- Overrides are versioned in `health_score_weights_history`.

### UI requirements

Every health score surface shows the breakdown, not just the number:

```
Pump-A12   Health 67 / 100   (down from 92 over 14 days)

  -20   vibration anomaly         (started 3 days ago)     → [Investigate]
  -10   PM overdue                (due 2 days ago)         → [Schedule]
  -3    temperature spike          (last 24h)              → [Monitor]

[30-day trend chart with annotations: PM done, anomaly detected]
```

Each component:

- Is clickable; drills into the underlying readings, records, or alerts.
- Has an actionable button (Investigate, Schedule, Acknowledge, Monitor).
- Shows the timestamp when it started contributing to the drop.

The asset health page also shows a 30-day trend chart annotated with maintenance events.

### ML is allowed inside components, never at the top level

If a component is itself ML-derived (e.g., `vibration_anomaly_penalty` comes from the AnomalyEngine which uses a shared population-prior model per [ADR-0011](ADR-0011-shared-population-prior-ml-models.md)), the drill-down shows **SHAP feature attributions** to explain what drove that sub-score.

The top-level health number remains arithmetic; the explainability story is "this component dropped 20 points → click → see the SHAP breakdown for the contributing model."

### Persistence

- `asset_health_snapshot` — one row per asset per day with `score`, `components_json` (each component's value + reason), `computed_at`. Powers trend charts and audit ("why was the score 60 on March 5?").
- `health_score_weights` — current per-tenant overrides.
- `health_score_weights_history` — append-only audit of override changes.

### Strict prohibitions

- The top-level health score is **never** the direct output of a regressor or neural network.
- The score **never** appears in UI without its component breakdown.
- The component list **never** changes silently; additions are migrations with version bumps.
- The score **never** influences automated WO creation without operator confirmation in v1. (Predictive WO is a future feature requiring its own ADR.)

## Alternatives considered

- **Train a regressor on (sensor data + maintenance history → operator-rated health).** Operators do not produce enough labelled data; the regressor would be both opaque and undertrained. Rejected.
- **Single anomaly score promoted to "health".** Loses the multi-signal story; calibration overdue is invisible. Rejected.
- **Pure rule-based (no ML, no anomaly, just thresholds).** Acceptable as a v0 stub but misses signal that the AnomalyEngine catches. Rejected as a permanent solution.

## Consequences

**Positive**
- Operators trust the number because they can audit it.
- Auditors accept it because every score drop has a documented cause.
- Tenant customisation is a configuration change, not a code change.
- Debugging "why is this asset's health 60?" is a single table lookup.

**Negative / Costs**
- The arithmetic does not capture every nuance an ML model might. We accept this; explainability beats marginal accuracy.
- Adding a new component is a migration, not a config change. Acceptable — components are sensor categories, not parameters.

## Future work

- **Predictive component:** an ML-derived "predicted health 7 days out" alongside the current health, shown as a separate forecast line on the trend chart. Same arithmetic top-level, ML allowed inside.
- **Component anomalies of anomalies:** detect when a component score itself starts behaving abnormally (the meta-anomaly).

## Enforcement

- Code review: any code path that computes `health` outside `libs/reporting/src/health-score.engine.ts` is rejected.
- UI review: a health score component that shows only a number with no breakdown is rejected at design review.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised composable + explainable asset health score as ADR. |
