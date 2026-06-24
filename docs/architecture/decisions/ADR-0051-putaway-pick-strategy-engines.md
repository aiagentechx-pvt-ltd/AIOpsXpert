# ADR-0051 — Putaway & Pick Strategy Engines

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Where a received lot is stored and which lot(s) satisfy a pick
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0047](ADR-0047-stock-availability-quality-status.md), [ADR-0046](ADR-0046-warehouse-analytics-dashboards-reports.md)

---

## Context

Putaway and pick logic were previously deferred as "configure later." Left unspecified, the natural failure mode is to copy SAP's notoriously complex putaway-strategy configuration — widely cited as a setup/usability burden (ADR-0045). A bounded, named set of strategies is needed instead.

## Decision

**Pure engines in `libs/warehouse`, a small closed set of named strategies chosen by a simple per-warehouse/per-category setting — not a generic rule-builder.** This mirrors the existing `libs/assignment` strategy-enum precedent (SkillMatch/LeastLoaded/RoundRobin/Fifo) and deliberately avoids SAP's putaway-strategy config complexity.

- **`PutawayStrategyEngine.suggestLocation(stockLot, candidateLocations, strategy)`** — strategies: `consolidate` (merge with an existing same-material lot; default), `fixed_bin` (material's home bin), `nearest_empty`, `zone_by_category` (e.g. cold-chain → cold zone, hazmat → hazmat zone).
- **`PickStrategyEngine.selectLots(material, qty, availableLots, strategy)`** — strategies: `fefo` (default; pharma; already specified in ADR-0038), `fifo`, `lifo`, `fixed_bin`. Always pre-filtered by ATP + `qualityStatus='unrestricted'` + not-frozen + not-expired (ADR-0047).

Both engines are deterministic, version-stamped, and unit-tested, mirroring `contract-credit.engine.spec.ts`. The strategy defaults on `MaterialCategory`, overridable per material/warehouse. This makes ADR-0046's bin-utilization dashboard actionable — putaway can target under-used bins.

## Alternatives considered

- **A generic configurable putaway/pick rule-builder.** Rejected — this is precisely the SAP config-complexity trap (ADR-0045); a small named-strategy enum covers the real cases at a fraction of the build and operator-training cost.
- **No strategy abstraction — hardcode FEFO everywhere.** Rejected — non-pharma verticals legitimately want FIFO/LIFO/fixed-bin, and putaway needs its own independent strategy choice (e.g. cold-chain zoning) that FEFO doesn't address.

## Consequences

**Positive**
- Strategy selection is a data setting, not a code fork, and stays explainable/deterministic — directly serving the AI-readiness "deterministic, replayable engines" requirement (ADR-0045).

**Negative / Costs**
- A genuinely new strategy (beyond the four named per engine) requires a code change, not a configuration change — an accepted, bounded trade-off versus a rule-builder's open-ended complexity.

## Enforcement

- New putaway/pick behavior must be added as a named strategy in these engines, with a unit test — review rejects ad-hoc location/lot-selection logic embedded directly in services.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Promoted putaway/pick strategy engines from deferred to in-scope as a named, bounded strategy set. |
