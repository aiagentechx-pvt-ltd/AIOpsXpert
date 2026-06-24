# ADR-0043 — Multi-Tier Stores (Main Store / Sub-Store) and Internal Replenishment

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Internal stock flow between a central RM store and line-side/feeder sub-stores
- **Related:** [ADR-0017](ADR-0017-canonical-operational-topology.md), [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0039](ADR-0039-rm-sourcing-procurement-model.md)

---

## Context

A common manufacturing pattern: a central RM store issues material to sub-stores (line-side/feeder stores) positioned near production, which allocate to specific lines based on planned production quantities, and which request replenishment from the main store based on cumulative outstanding demand. This is the same problem SAP addresses with Production Supply Areas, Kanban control cycles, and MRP backflush — notoriously difficult to configure correctly (see ADR-0045).

## Decision

**Main Store and Sub-Store are both ordinary `TopologyNode` rows — not a new `Warehouse`/`SubWarehouse` hierarchy entity.** [ADR-0017](ADR-0017-canonical-operational-topology.md) is explicit and non-negotiable: there is exactly one operational hierarchy; creating any parallel hierarchy table is strictly forbidden, specifically to prevent this exact "just one more small tree" temptation. A sub-store is a storage area — `TopologyNode` already models that, typically at `Zone` level (or `Building`/`LineWardUnit` if large/significant enough to be a peer of a production line). They are tagged for reporting via the existing JSONB escape hatch: `topologyNode.attributes.warehouseRole: 'main_store' | 'sub_store'`. `StockLot`/`WarehouseLocation` (ADR-0038) need zero changes — they already anchor via `topologyNodeId`.

**Spatial nesting and stock-flow are two different relationships, not one.** A sub-store's place in the `TopologyNode` *tree* is wherever it's physically located; which main store replenishes it is captured by movement/request records below, not by requiring tree parent-child adjacency. The two must not be conflated.

**Two genuinely new entities — not a hierarchy:**

- **`MaterialAllocation`** — forward-looking planned demand (e.g. "Line 3 plans to consume 500 units today"). Cannot live in the append-only `StockMovement` ledger, because a plan that can be revised or cancelled is a fundamentally different kind of fact than an immutable record of something that happened. Fields: `materialId`, `materialVariantId?`, `sourceTopologyNodeId` (the sub-store), `topologyNodeId?`/`assetId?` (the consuming line, per the standard ADR-0017 anchor pair), `referenceType`/`referenceId`, `plannedQuantity`, `issuedQuantity` (incremented as real `consume` movements fulfill it), `status` (`'planned'|'partially_issued'|'fulfilled'|'cancelled'`), `neededByDate?`. No existing production-scheduling/MRP entity exists to hang this off (`ProductionRun` is execution-only/actuals — `libs/domain/src/interfaces.ts:1189`), so `MaterialAllocation` carries its own `plannedQuantity` rather than assuming a planning module that doesn't exist; building that module is out of scope here.
- **`StockTransferRequest`** — the sub-store's replenishment ask to the main store; the internal sibling of `MaterialRequisition` ([ADR-0039](ADR-0039-rm-sourcing-procurement-model.md)) — same shape (a request that becomes a movement), different counterparty (an internal `TopologyNode`, not a `Vendor`). Fields: `materialId`, `materialVariantId?`, `sourceTopologyNodeId` (main store), `destinationTopologyNodeId` (sub-store), `requestedQuantity`, `status` (`'requested'|'approved'|'in_transit'|'fulfilled'|'cancelled'`), `requestedBy`, `approvedBy?`. Fulfillment generates the same `transfer`-type `StockMovement` pair already designed in ADR-0038 — no new movement type.

**Replenishment quantity is one deterministic, explainable engine function, not a configurable strategy.** `libs/warehouse` gains `calculateReplenishmentSuggestion(subStoreTopologyNodeId)`: sums open `MaterialAllocation` demand, subtracts current on-hand and in-transit `StockTransferRequest` quantity, returns a suggestion with each component named (`openAllocationDemand`, `currentOnHand`, `inTransit`, `suggestedQuantity`) — the same "explainable, never opaque" discipline already required for Asset Health Score ([ADR-0013](ADR-0013-asset-health-score.md)). Deliberately avoids the SAP trap of multiple configurable replenishment strategies (Kanban vs. reorder-point vs. JIT, each needing separate control-cycle setup).

**External ERP reporting of main-store issues reuses the existing `libs/integration` connector abstraction** (the same pattern as the existing Tally connector) — no new integration mechanism, deferred in detail since no specific ERP target is named yet.

## Alternatives considered

- **New `Warehouse` entity with `parentWarehouseId`.** Rejected outright — this is the exact parallel-hierarchy mistake ADR-0017 was written to prevent. Caught during planning before any code was written.
- **Cram planned allocation into `StockMovement`.** Rejected — breaks the ledger's append-only/immutable invariant; a cancellable plan is not the same kind of fact as a recorded event.
- **Configurable replenishment strategies (Kanban/reorder-point/JIT) from day one.** Rejected — exactly the SAP control-cycle setup complexity real users cite as a burden; ship one deterministic calculation, add configurability only if a real need for an alternative strategy appears.

## Consequences

**Positive**
- Zero new hierarchy infrastructure; sub-stores are immediately compatible with every existing `TopologyNode`-anchored capability (reporting, anchoring, ADR-0042 identifiers).
- Replenishment suggestions are auditable and explainable to a sub-store manager, not a black-box MRP run.

**Negative / Costs**
- None significant; this is additive to ADR-0038's existing entities.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved multi-tier store modeling without introducing a parallel hierarchy; specified `MaterialAllocation` and `StockTransferRequest`. |
