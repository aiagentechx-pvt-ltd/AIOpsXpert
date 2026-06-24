# ADR-0048 — Unit of Measure Model

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Purchase/issue/stock unit-of-measure conversion for materials bought in one unit and consumed in another
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0039](ADR-0039-rm-sourcing-procurement-model.md)

---

## Context

A real, common pain ignored by the original warehouse design: fabric is bought in rolls but consumed in metres, API is bought in kg but dispensed in grams, fasteners are bought in cartons but stocked in pieces. Without a UoM conversion model, every receipt/issue requires error-prone manual math — a recurring complaint about ERPs that get this wrong.

## Decision

**`MaterialMaster.baseUnitOfMeasure` remains the single stock-keeping UoM.** All `StockMovement` and `StockLot` quantities are stored in base UoM, always — one source of truth for stock math, no ambiguity in the ledger.

**A small `MaterialUom` side-table** holds alternate units: `materialId` (FK), `uomCode`, `conversionFactorToBase`, `uomType` (`'purchase'|'issue'|'stock'`). Conversion is applied **at the boundary**, never inside the ledger: PO receipt converts purchase-UoM → base (ADR-0039 goods receipt), the issue UI converts base → display UoM. Keyed by `materialId`, queryable, supports N alternate units without schema churn — not JSONB, because conversion factors are used in arithmetic and must be typed/validated.

**Priority.** Schema (the side-table plus receipt-time conversion) is P0 — PO-receipt-into-stock is broken without it for any tenant whose purchase UoM differs from stock UoM. Richer issue-time UoM choice in the UI is P1. If a pilot tenant only ever transacts in one UoM, the table is simply empty and base UoM is used throughout — zero overhead for the common case.

**Migration note.** This is the only genuinely separate new migration from the ADR-0047 set: `AddMaterialUomTable`, sequenced after `material_master` exists. The `scrap` movement type (ADR-0047) is just a new enum value in the `stock_movement` CREATE.

## Alternatives considered

- **Store quantities in whatever UoM was used at capture time, with a `uom` column per movement.** Rejected — this is exactly the ambiguity that makes ERP stock math error-prone; a single base-UoM ledger is unambiguous and simpler to aggregate.
- **A generic units-of-measure conversion graph (arbitrary unit-to-unit, not just to-base).** Rejected — no current requirement needs transitive conversion between two non-base units; a flat to-base factor is sufficient and avoids unnecessary generality.

## Consequences

**Positive**
- Receipt and issue math is correct by construction; no manual unit conversion at the point of entry.
- The stock ledger has exactly one unambiguous unit per material.

**Negative / Costs**
- Every UoM-aware receipt/issue path must apply the boundary conversion — a discipline requirement enforced in review, same as the ATP-check requirement in ADR-0047.

## Enforcement

- Any code path that writes to `StockMovement`/`StockLot` in a non-base UoM without going through the `MaterialUom` conversion function is rejected in review.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved unit-of-measure conversion as the functional-completeness review's third gap-fill. |
