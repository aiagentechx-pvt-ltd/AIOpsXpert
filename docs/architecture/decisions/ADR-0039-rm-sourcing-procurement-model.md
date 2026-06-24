# ADR-0039 — RM Sourcing/Procurement Model: Extend, Don't Duplicate

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Raw-material-for-production sourcing, as distinct from existing MRO spares procurement
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0043](ADR-0043-multi-tier-stores-and-internal-replenishment.md)

---

## Context

The existing `PurchaseOrder`/`PurchaseOrderItem` and `PartsIndent` domain models (`libs/domain/src/interfaces.ts:1073-1099, 1219-1251`) are shaped for MRO spare-parts procurement: `PurchaseOrderItem.partId` references a `SparePart`, and `PartsIndent.workOrderId` ties indents to maintenance work orders. RM sourcing for production has no purchase-requisition, RFQ, or vendor-scoring workflow today. The repository's own anti-duplication rule (AGENTS.md) requires checking whether this is a genuine extension of an existing concern or a new one before building anything.

## Decision

**Extend the existing `PurchaseOrder` aggregate; do not fork a parallel `RmPurchaseOrder`.** `PurchaseOrderItem` gains `itemType: 'spare_part' | 'raw_material'` and a generalized `itemRefId` (replacing the spares-specific `partId`, via an additive-then-cleanup migration: add the new field, backfill `itemType='spare_part'` for existing rows, only remove `partId` once call sites are updated). Same approval workflow, same vendor relationship, same GST/costing fields — this is one concern (procurement) with two item kinds, not two concerns.

**`PartsIndent` is *not* generalized.** RM sourcing gets its own new aggregate, **`MaterialRequisition`** (`libs/domain/src/material.ts`), because the triggering business event genuinely differs: `PartsIndent` originates from a maintenance work order's parts need; `MaterialRequisition` originates from production planning/MRP shortage against a `topologyNodeId` (a production line), not a work order. Both converge on the same `PurchaseOrder` aggregate downstream, but they diverge upstream because their originating triggers are different domain events — this is a deliberate non-duplication, not an inconsistency.

**`Vendor` is reused as-is** — it is already generic (not spares-specific). `ServiceContract` (SLA-focused) is *not* reused for RM supply agreements; if RM needs vendor pricing agreements, that is a small new `VendorPriceList` model (not designed in detail here — see Deferred).

**New `MaterialMaster`/`MaterialCategory` domain model (per ADR-0038) is the catalog `MaterialRequisition` and the extended `PurchaseOrderItem` reference**, rather than RM sourcing inventing its own item-master concept.

## Alternatives considered

- **Fork a parallel `RmPurchaseOrder` entity.** Rejected — same approval/vendor/costing shape as the existing `PurchaseOrder`; forking risks behavior drift between the two procurement flows and directly violates the repository's anti-duplication principle.
- **Generalize `PartsIndent` into a universal requisition entity covering both spares and RM.** Rejected — the triggering events (maintenance need vs. production-planning shortage) are different enough that a single entity would need a confusing dual-purpose shape; two small, clear aggregates converging on one `PurchaseOrder` is simpler to reason about than one aggregate branching on origin.

## Consequences

**Positive**
- One procurement approval/costing/vendor pipeline serves both spares and RM sourcing.
- `MaterialRequisition` cleanly anchors to production context (`topologyNodeId`) without forcing a fake work-order reference.

**Negative / Costs**
- The `partId` → `itemRefId` migration on `PurchaseOrderItem` must be sequenced carefully (additive column first, cleanup later) and requires reviewing current call sites in `apps/api` before the cleanup phase — flagged as needing execution-time verification, not assumed here.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved RM sourcing as an extension of `PurchaseOrder`, with a new sibling `MaterialRequisition` rather than generalizing `PartsIndent`. |
