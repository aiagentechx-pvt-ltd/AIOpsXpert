# ADR-0044 — Stock Reconciliation, Audit, and Freezing; Production Returns

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Cycle counts, regulatory stock audits, quality/count-driven stock freezes, production material returns
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0001](ADR-0001-regulated-process-workflow.md)

---

## Context

Three more real, planned warehouse workflows are required: material returned from production back to store, periodic stock reconciliation/cycle counts, formal regulatory stock audits, and the ability to freeze stock during a count or quality hold.

## Decision

**Production returns are simply another `StockMovement` type — `return`.** Moves quantity from the consuming context back to the sub-store's `StockLot`, referencing the originating `MaterialAllocation` ([ADR-0043](ADR-0043-multi-tier-stores-and-internal-replenishment.md)) via the existing `referenceType`/`referenceId` pattern, so `MaterialAllocation.issuedQuantity` nets back down correctly. No new entity.

**Cycle counts and formal regulatory audits share one entity, not two.** They are the same underlying workflow (planned count → physical entry → variance → adjustment) at different levels of formality:

- **`StockCount`** — `topologyNodeId` (the store/zone counted), `scheduledDate`, `status` (`'scheduled'|'in_progress'|'completed'|'cancelled'`), `countType` (`'cycle_count'|'full_physical'|'spot_check'|'regulatory_audit'`), `createdBy`.
- **`StockCountLine`** — `stockCountId` (FK), `stockLotId`, `systemQuantity` (snapshot at count start), `countedQuantity`, `varianceQuantity` (computed), `status` (`'pending'|'counted'|'variance_approved'|'adjusted'`).
- Approving a variance generates an `adjustment`-type `StockMovement` referencing the `StockCountLine` — the existing `adjustment` movement type (ADR-0038) is exactly what this needs; no new movement type.
- **Formal regulatory audits (`countType='regulatory_audit'`) route sign-off through the existing e-signature/regulated-audit-ledger infrastructure** (`libs/esignature`, `libs/audit`) already built for GxP processes per [ADR-0001](ADR-0001-regulated-process-workflow.md) — not a new, parallel audit mechanism. Building a second audit concept here would repeat the anti-duplication mistake this plan has avoided everywhere else.

**Stock freezing is explicit, scoped, and enforced inside the pure engine — not a UI checkbox someone can forget.** New **`StockFreeze`**: `scope` (`'lot'|'location'|'material'`), `targetId`, `reason`, `frozenBy`, `frozenAt`, `releasedBy?`, `releasedAt?`, `status` (`'active'|'released'`), `referenceType?`/`referenceId?` (linking to the triggering `StockCount` or quality hold). The `libs/warehouse` engine checks for an active `StockFreeze` matching the lot/location/material **before allowing any `pick`/`consume`/`dispatch`/`transfer`** — a hard, deterministic business rule, the same anti-misconfiguration discipline already applied to FEFO enforcement in [ADR-0038](ADR-0038-warehouse-and-inventory-model.md). Freeze/release actions write to the existing audit ledger.

## Alternatives considered

- **A separate `Audit` entity distinct from `StockCount`.** Rejected — identical underlying workflow shape; a `countType` discriminator plus reuse of existing e-signature/audit-ledger infrastructure for the regulatory case avoids building a second concept.
- **Stock freeze as a status flag checked only by the UI, not the engine.** Rejected — exactly the kind of "easy to forget to apply" misconfiguration risk this plan has rejected for FEFO and movement-type cryptic codes; the engine itself must refuse movements against frozen stock.

## Consequences

**Positive**
- Production return flow closes the allocation loop started in ADR-0043 without new entities.
- One reconciliation/audit concept scales from a casual cycle count to a formal, signed-off regulatory audit.
- Frozen stock cannot be accidentally moved, regardless of UI state.

**Negative / Costs**
- None significant; this is additive to ADR-0038/0043's existing entities and reuses existing audit/e-signature infrastructure rather than building new mechanisms.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Specified production returns, unified cycle-count/audit modeling, and engine-enforced stock freezing. |
