# ADR-0050 — Bill of Materials, Kitting & Production Consumption

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** BOM/recipe/tech-pack definition, component explosion, and linking production consumption to the stock ledger
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0047](ADR-0047-stock-availability-quality-status.md)

---

## Context

No BOM concept exists today: `ComponentEntity` is asset-decomposition only, and `ProductionRun` has no material-input link. Without a BOM, production consumption cannot be derived or reconciled against planned material usage — a gap that blocks both `MaterialAllocation` (ADR-0043) from having a real source of planned quantities and any future costing (ADR-0054).

## Decision

**`BillOfMaterials` + `BomLine`** (`libs/domain/src/material.ts`): a finished-good/WIP `materialId` maps to component lines (`componentMaterialId`, `quantityPerUnit`, `uom`, `scrapPercent?`). **Versioned like process-workflow definitions** — a BOM change is a new version; in-flight production binds to the version it started with. Pharma calls this a formulation/recipe, apparel calls it a tech-pack BOM — same structure, vertical-specific naming, the same semantic-overloading precedent already accepted for `TopologyNode`.

**Kitting/consumption engine** (`libs/warehouse`): `explodeBom(bomVersion, productionQuantity) → required component quantities`; `issueKit(...)` emits the `consume`/`pick` `StockMovement`s for all components, reusing ADR-0038's ledger and ADR-0047's ATP/FEFO/freeze rules. Links `ProductionRun → consumed movements` via the existing `referenceType='production_run'` pattern — closing the gap that `ProductionRun` currently has no material linkage.

**Backflush vs. manual issue** is a per-material/category setting. Default is **manual issue** (simpler, fully auditable); **backflush** (auto-consume components when a `produce` movement is recorded) is opt-in for high-volume lines.

**Numbering** via the existing generic `PmNumberingEngine.generateCode()` plus a new `bomNumberFormat` on `TenantConfig`, alongside `pmNumberFormat`/`woNumberFormat`.

## Alternatives considered

- **Unversioned BOM (in-place edits).** Rejected — an in-flight production order must remain bound to the recipe it started with; editing a live BOM would silently change what an in-progress run is consuming against.
- **Always backflush.** Rejected — backflush hides discrepancies until a count catches them; manual issue is the safer, fully-auditable default per the same anti-misconfiguration discipline as FEFO enforcement (ADR-0038).
- **A generic recipe/configuration engine spanning all verticals' specific needs (cure times, dye lots, etc.) from day one.** Rejected — ship the line-item explosion that's actually needed now; vertical-specific richness is an additive extension when a real tenant needs it.

## Consequences

**Positive**
- Production consumption is finally derivable and auditable against a defined recipe, closing the `ProductionRun` material-linkage gap.
- `MaterialAllocation` (ADR-0043) gains a real source for planned quantities once BOM-driven planning is layered on later.

**Negative / Costs**
- BOM versioning adds a migration/version-binding discipline that must be respected by any future production-planning module (ADR-0053/0054 area).

## Enforcement

- Any in-flight `ManufacturingOrder`/`ProductionRun` must reference a specific `bomVersionId`, never "the current BOM" — review rejects code paths that resolve BOM by material ID alone for an order already released.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Promoted BOM/kitting/production-consumption from deferred to in-scope. |
