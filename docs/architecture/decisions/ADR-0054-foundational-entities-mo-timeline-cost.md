# ADR-0054 — Three Foundational Entities: ManufacturingOrder, TimelineEvent, CostSnapshot

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** The production-order spine, the human-readable activity feed, and per-order operational cost rollup — schemas ship in Layer 1
- **Related:** [ADR-0017](ADR-0017-canonical-operational-topology.md), [ADR-0050](ADR-0050-bill-of-materials-kitting-consumption.md), [ADR-0053](ADR-0053-work-center-master.md), [ADR-0045](ADR-0045-product-principles-and-ai-readiness.md), [ADR-0055](ADR-0055-delivery-discipline-architectural-freeze.md)

---

## Context

Added per CTO/PO review of the warehouse-expansion design. `MaterialAllocation` (planned draw) and `ProductionRun` (execution actuals) exist with no header tying them together — a recipe for integration spaghetti as more modules (quality, dispatch, costing) need to reference "this production order." The reviewer rated these three additions ⭐⭐⭐⭐⭐/⭐⭐⭐⭐, the highest-leverage in the review, because retrofitting them after other modules are built would force a year-2 refactor of every production/event/cost touchpoint.

## Decision

**Ship the schema for all three in Layer 1, before their rich features**, because everything else attaches to them.

**`ManufacturingOrder` (MO) — the production spine.** The released instruction to make a quantity of a product: `id, tenantId, orderNumber, status ('draft'|'released'|'running'|'completed'|'closed'|'cancelled'), productMaterialId, bomVersionId?` (ADR-0050), `plannedQuantity, actualQuantity?, plannedStart?, plannedEnd?, topologyNodeId` (the line, ADR-0053), `assetId?, batchId?` (pharma), `priority, yieldPercent?`. `MaterialAllocation`, `ProductionRun`, `InspectionRecord`, and `DispatchOrder` all reference the MO via the existing `referenceType`/`referenceId` pattern. **MO is the order header, not the scheduler** — releasing an MO is a manual action; finite-capacity scheduling/MRP stays deferred. Anchors per ADR-0017. Numbering via `PmNumberingEngine` plus a new `moNumberFormat` on `TenantConfig`.

**`TimelineEvent` — the universal, human-readable activity feed (the AI Level-1 enabler).** A denormalized projection **fed by an event-bus subscriber on the existing `DomainEvent` stream — not a fourth write-source.** The `DomainEvent` bus, the regulated-audit-ledger, and the `StockMovement` ledger remain authoritative; `TimelineEvent` is derived, so there is no dual-write risk. **Strict typed contract, no `metadata: any`:** `id, tenantId, entityType, entityId, eventType, actorType ('human'|'ai_agent'|'system'), actorId, occurredAt, topologyNodeId?, summary` (human string, e.g. "Lot ABC quarantined at IQC"), `severity ('info'|'warning'|'critical')`, **`correlationId`** (ties an end-to-end story: `MO-001 → Receive → Issue → QC → Dispatch`), and a typed discriminated `payload` keyed by `eventType`. The `correlationId` is what lets a future AI layer reconstruct narratives in one indexed scan instead of expensive multi-table joins. Examples: PO Created, Material Received, Lot Quarantined, QC Approved, MO Started, FG Produced, Dispatch Completed. Schema and the writing subscriber ship in Layer 1; rich timeline UI/NL queries come in Layer 4.

**`CostSnapshot` — operational cost rollup per MO, estimated vs. actual.** Per component (material, labor, machine, utility): `estimatedCost`, `actualCost`, `varianceCost`, plus `totalEstimated`, `totalActual`, `totalVariance`, `yieldPercent`, `computedAt`, `modelVersion`, `manufacturingOrderId`. Estimate is computed at MO release (BOM × standard costs); actual accrues from real movements/runtime; variance = actual − estimated — the difference between mere reporting ("it cost X") and optimization ("it exceeded budget by Y because of material variance"). A pure, explainable engine mirroring `asset-health`'s named components, composing pieces that already exist: material = consumed `StockMovement` × `unitCost`; utility = reuse `libs/reporting`'s energy-cost functions; machine = `WorkCenter` machine rate × runtime; labor = `WorkCenter` manning × standard rate. Operational costing, distinct from financial cost-center/GL accounting, which stays deferred. Schema ships in Layer 1; the full estimated-vs-actual engine in Layer 2-3.

**Migrations:** `AddManufacturingOrderTable`, `AddTimelineEventTable`, `AddCostSnapshotTable`; additive `manufacturing_order_id?` references on `material_allocation`/`production_run`/`inspection_record`/`dispatch_order`; `moNumberFormat` on `tenant_config`.

## Alternatives considered

- **Defer all three until the modules that need them are built.** Rejected per CTO review — adding them after `MaterialAllocation`/`ProductionRun`/`InspectionRecord`/`DispatchOrder` already exist independently would force a breaking retrofit of every one of them; the schema cost now is small and the retrofit cost later is large.
- **`TimelineEvent.payload` as a free `any`/JSONB bag with no per-`eventType` typing.** Rejected per the second CTO review — an untyped payload defeats the purpose of a structured AI-readable substrate; a discriminated union keyed by `eventType` is the typed-column doctrine (ADR-0017) applied to events.
- **Let `TimelineEvent` be a write source in its own right (services write to it directly).** Rejected — would create a second source of truth alongside `DomainEvent`/audit-ledger/`StockMovement`; deriving it via a subscriber keeps exactly one authoritative writer per fact.

## Consequences

**Positive**
- No year-2 refactor: every future production/event/cost touchpoint has a spine to attach to from day one.
- `TimelineEvent.correlationId` gives any future AI/NL layer a cheap, indexed way to reconstruct end-to-end stories.

**Negative / Costs**
- Three new tables and a new event-bus subscriber ship before their full feature set is built — accepted cost per the CTO review's explicit "schema now, features later" framing.

## Enforcement

- `TimelineEvent` may only be written by its event-bus subscriber, never directly by application services — review rejects any direct write path.
- New `TimelineEvent.eventType` payload shapes must be added to the discriminated union, never as a generic `any`/untyped field.
- `TopologyNode`, `StockMovement`, `MaterialMaster`, `TimelineEvent`, and `ManufacturingOrder` are frozen foundations per ADR-0055 — breaking changes require a formal ADR revision.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session, per CTO/PO review) | Added ManufacturingOrder, TimelineEvent, and CostSnapshot as Layer-1 foundational schema. |
