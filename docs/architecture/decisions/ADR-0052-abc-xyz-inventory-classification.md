# ADR-0052 — ABC/XYZ Inventory Classification

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Consumption-value and demand-variability classification per material, driving cycle-count frequency and safety-stock policy
- **Related:** [ADR-0044](ADR-0044-stock-reconciliation-audit-and-freezing.md), [ADR-0013](ADR-0013-asset-health-score.md), [ADR-0046](ADR-0046-warehouse-analytics-dashboards-reports.md)

---

## Context

ABC/XYZ classification was previously deferred. Without it, cycle-count scheduling (ADR-0044) and reorder/safety-stock policy have no data-driven prioritization — every material gets counted/reordered with the same blanket policy regardless of value or volatility, which neither matches real warehouse practice nor this codebase's existing "explainable, never opaque" discipline.

## Decision

**A pure engine mirroring `libs/asset-health/src/health-score.engine.ts`** (named components, human-readable explanation, version stamp — explainable, never opaque). New `libs/warehouse` engine `classifyAbcXyz(inputs) → { abcClass, xyzClass, components: [{name, value, explanation}], computedAt, modelVersion }`:

- **ABC** by annual consumption value (Pareto: A ≈ top 80% of value, B ≈ next 15%, C ≈ last 5%) — drives cycle-count frequency (A items counted most often, feeding ADR-0044's `StockCount` scheduling) and reorder tightness.
- **XYZ** by demand variability (coefficient of variation: X steady/predictable, Y variable, Z erratic) — drives safety-stock policy.

Runs as a **periodic job** mirroring `calibration-cron.service.ts` (monthly/quarterly). Result stored on a small **`InventoryClassification`** row keyed by material — typed `abcClass`/`xyzClass` columns, **not** `material.attributes` JSONB, because "show me all A-class items" is a real query (the ADR-0017 typed-column doctrine). Feeds the ADR-0046 consumption/velocity dashboard.

## Alternatives considered

- **Store the classification result only in `material.attributes` JSONB.** Rejected — directly contradicts the ADR-0017 typed-column rule for anything queried; "list all A items" is exactly such a query.
- **Compute classification on-demand at query time instead of as a periodic job.** Rejected — the underlying consumption-value/variability calculation is a non-trivial aggregation; a periodic recompute mirrors the already-proven `calibration-cron` cadence and avoids recomputing on every dashboard load.

## Consequences

**Positive**
- Cycle-count effort and safety-stock policy become data-driven instead of uniform, with every classification explainable via named components.

**Negative / Costs**
- Classification is only as fresh as the last periodic run (monthly/quarterly) — acceptable for its purpose (count/reorder prioritization), not intended for real-time decisions.

## Enforcement

- `InventoryClassification` must use typed `abcClass`/`xyzClass` columns; any change that moves this into a JSONB bag is rejected in review per ADR-0017.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Promoted ABC/XYZ classification from deferred to in-scope as an explainable periodic engine. |
