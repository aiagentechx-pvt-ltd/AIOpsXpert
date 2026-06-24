# ADR-0041 — FG Dispatch / Outbound Logistics Model

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Finished-goods picking, packing, and dispatch
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0017](ADR-0017-canonical-operational-topology.md)

---

## Context

FG Dispatch is the outbound counterpart to the warehouse model in [ADR-0038](ADR-0038-warehouse-and-inventory-model.md). It hard-depends on `StockLot`/the picking engine existing, but has no dependency on RM sourcing ([ADR-0039](ADR-0039-rm-sourcing-procurement-model.md)) — FG dispatch only needs FG-side `StockLot`s, which can come from production output independent of how RM was sourced.

## Decision

**New `DispatchOrder`** (`libs/domain/src/dispatch.ts`): `topologyNodeId?` (the FG warehouse Zone shipping from, per ADR-0017), `customerRef`/destination (free-text/JSON — a customer's address is not part of the tenant's own operational topology, so it is *not* a `TopologyNode`), `status` (`'draft'|'picked'|'packed'|'dispatched'|'delivered'`), `plannedDispatchDate`. **`dispatch_order_lot_link`** (many-to-many to `StockLot`, mirroring the existing `batch_asset_link` pattern) replaces a denormalized quantity column on `DispatchOrder` itself.

**Pick-list generation reuses the FEFO/picking logic already built in `libs/warehouse` (ADR-0038) rather than reimplementing it** — "available stock to pick" is the same concern whether picking for production consumption or for dispatch. This is a deliberate, legitimate one-way dependency: `libs/dispatch` depends on `libs/warehouse`'s pure exports, not the reverse.

**Dispatch consumes FG stock via the same `StockMovement` ledger** (movement type `dispatch`) already designed in ADR-0038 — no separate stock-deduction mechanism, no parallel ledger.

**Route/ETA logic is explicitly out of scope for this phase** — no new geo-routing engine is built now; this is deferred until real logistics complexity demands it.

## Alternatives considered

- **Reimplement FEFO/picking logic inside `libs/dispatch` independently.** Rejected — identical concern to production-consumption picking; duplicating risks behavior drift between the two consumers of the same `StockLot` pool.
- **Model customer destinations as `TopologyNode`s.** Rejected — a customer's delivery address is not part of the tenant's own operational hierarchy; conflating the two would violate the single-hierarchy principle from the other direction (pollution, not duplication).

## Consequences

**Positive**
- FEFO behavior is identical and consistent whether material is being consumed internally or dispatched externally.
- `DispatchOrder` is independently buildable in parallel with RM Sourcing, since it has no dependency on it.

**Negative / Costs**
- None of significance; this ADR is a straightforward application of patterns already established in ADR-0038.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Specified the FG Dispatch data model and confirmed its dependency-only-on-warehouse, not-on-RM-sourcing relationship. |
