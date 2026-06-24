# ADR-0047 — Stock Availability, Quality Status & Lot–Location Semantics

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Available-to-Promise, goods-receipt quality/stock status, lot↔bin-location keying, negative-stock and pick-concurrency prevention
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0044](ADR-0044-stock-reconciliation-audit-and-freezing.md), [ADR-0046](ADR-0046-warehouse-analytics-dashboards-reports.md)

---

## Context

The functional-completeness review found the most important *functional* gap in the original warehouse design: without an availability/quality-status model, the transaction layer double-promises stock and pharma RM receipts have no goods-receipt → QC → release control. SAP/Oracle ERPs treat Available-to-Promise and quality/stock status as foundational; this design had implied them without specifying them.

## Decision

**Lot–location keying (the foundational clarification).** A `StockLot` is a homogeneous quantity of one `material(+variant?+batch?)` **at one `WarehouseLocation`, with one quality status**. On-hand for a material is `SUM(quantityOnHand)` across its lots. A bin-to-bin transfer decrements the source lot and increments/creates a destination lot — this is why `transfer` is a movement, not a field edit. `StockLot.warehouseLocationId?` is nullable (a lot can sit at zone level before bin-level putaway). This makes ADR-0046's utilization dashboard computable: occupancy per bin = sum of lots there.

**Quality/stock status on the lot.** `StockLot.qualityStatus`: `'unrestricted'|'quarantine'|'blocked'|'rejected'`. Goods receipt sets the initial status from `MaterialCategory.defaultReceiptStatus` — pharma RM categories default to `quarantine`, general/apparel default to `unrestricted`. A lightweight QC release transition (`quarantine → unrestricted`, or partial release via lot split) is the goods-receipt→QC→release flow pharma legally requires. For `regulatory_audit`-grade tenants the release routes through the existing e-signature/audit-ledger infrastructure (same mechanism as ADR-0044), not a new one. A full QC-inspection module (sampling plans, test specs) is deferred to ADR-0049 — this ADR ships only the status attribute and the release gate, the minimum that makes pharma RM usable.

**Available-to-Promise, enforced in the pure engine.** `available = quantityOnHand − reservedQuantity − (active StockFreeze ? remaining : 0)`. A lot is pickable only if `qualityStatus='unrestricted'` and not frozen. `StockLot.reservedQuantity` (default 0): `reserve` increments it, `pick`/`consume` decrement both on-hand and reserved. FEFO picking (ADR-0038) selects only from available, unrestricted, unfrozen, unexpired lots. This single rule stops the classic ERP failure of promising the same stock twice.

**Negative-stock prevention and concurrency.** The engine hard-rejects any `pick`/`consume`/`transfer`/`dispatch` exceeding available quantity — a pure, unit-tested rule. Concurrent picks of the last units are resolved with optimistic locking on the existing `BaseTenantEntity.version` column (one writer wins, the other retries), reusing the pattern already proven in `task-claim-concurrency.integration.ts`.

**`scrap` movement type**, distinct from `adjustment`: material damaged/destroyed in storage, with a reason, so shrinkage reporting (ADR-0046) separates count-variance from deliberate write-off.

**Migration note.** Because this is greenfield, `warehouse_location_id`, `quality_status`, and `reserved_quantity` fold directly into the initial `stock_lot` CREATE (ADR-0038 migration 4), and `default_receipt_status` folds into the initial `material_category` CREATE (migration 1) — no ALTER-right-after-CREATE.

## Alternatives considered

- **Compute availability as a live `SUM` over movements with no separate `reservedQuantity` column.** Rejected — reservation is a planning-time fact (before a movement exists), not derivable from the movement ledger alone.
- **Quality status as a field on `MaterialMaster` instead of `StockLot`.** Rejected — quality status is per-physical-lot (one batch can pass while another of the same material fails), not per-material.
- **Pessimistic row locking for concurrent picks.** Rejected — optimistic locking on `version` is the already-proven, lower-contention pattern in this codebase.

## Consequences

**Positive**
- Pharma RM is legally usable from day one (quarantine → QC release is structural, not bolted on).
- Stock can never be double-promised; the engine rejects over-commitment deterministically.

**Negative / Costs**
- Every pick/consume/dispatch path must call the ATP check — a discipline requirement on all future warehouse engine functions, enforced in code review.

## Enforcement

- Any new movement-producing engine function that does not check `qualityStatus`/freeze/reserved-vs-available before debiting a lot is rejected in review — mirrors the FEFO-enforcement discipline already established in ADR-0038.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved availability, quality-status, and lot-location semantics as the functional-completeness review's highest-priority gap-fill. |
