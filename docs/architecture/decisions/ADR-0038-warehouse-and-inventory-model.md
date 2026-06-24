# ADR-0038 — Warehouse & Inventory Model (Material Master, Variants, Batch Extension)

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** RM and FG stock for all verticals (general manufacturing, Apparel, Pharma API, Pharma Drug Product/Formulations & Dosage)
- **Related:** [ADR-0017](ADR-0017-canonical-operational-topology.md), [ADR-0006](ADR-0006-tenant-isolation.md), [ADR-0042](ADR-0042-physical-identifier-and-capture-method-strategy.md), [ADR-0043](ADR-0043-multi-tier-stores-and-internal-replenishment.md), [ADR-0044](ADR-0044-stock-reconciliation-audit-and-freezing.md)

---

## Context

AIOpsXpert is extending from maintenance management into full RM→FG warehouse operations across three materially different verticals: general manufacturing, Apparel (style/color/size variants, each independently stocked), and Pharma (both API — Active Pharmaceutical Ingredient — and Drug Product/Formulations & Dosage, GxP-regulated with batch genealogy, potency, and expiry requirements). The founder's framing was "one entity with quantities and everything else as properties" — a reasonable instinct (one schema, not three forked hierarchies) that needed refinement against this codebase's own established doctrine.

## Decision

**One unified schema, not a generic properties bag, split along lifecycle and query-need boundaries:**

1. **`MaterialMaster`** (new, `libs/domain/src/material.ts`) — the WHAT, no quantity, ever. `materialCode`, `name`, `materialType` (`'raw_material'|'wip'|'finished_good'`), `materialCategoryId` (FK), `baseUnitOfMeasure`, `hasVariants` (bool), `requiresBatch` (bool), `status`, `reorderPoint?`, `defaultVendorId?`, `qrCode?`/`barcodeValue?` (see ADR-0042), `attributes?` (jsonb, descriptive-only).
2. **`MaterialCategory`** (new) — mirrors `AssetCategoryEntity` field-for-field: `industryType` (`'general'|'apparel'|'pharma_api'|'pharma_drug_product'`), `defaultUnitOfMeasure?`, `defaultHasVariants`, `defaultRequiresBatch`, `regulatoryApprovals` (jsonb string[]). Category-level defaults are why creating a material is a 2-3 field action, not a multi-screen wizard.
3. **`MaterialVariant`** (new, only when `hasVariants=true`) — `variantCode`, `color?`, `size?` (real typed nullable columns, **not** a generic dimension/EAV table), `qrCode?`/`barcodeValue?`, `reorderPoint?`, `status`.
4. **`StockLot`/`StockMovement`/`WarehouseLocation`** (new, `libs/domain/src/warehouse.ts`) — `StockLot.materialId` (mandatory FK) + `materialVariantId?` (nullable). Quantity is a projection over an append-only `StockMovement` ledger (receipt/putaway/pick/consume/produce/transfer/adjustment/dispatch/return). Anchored via `topologyNodeId?`/`assetId?` per ADR-0017, never new parallel FK columns.
5. **`Batch` extension** (existing entity from Sprint 7, additive only) — `batchKind?` (`'api'|'drug_product'`), `dosageForm?`, `strength?`, `potencyPercent?`/`assayPercent?`, `manufacturingDate?`, `expiryDate?` (indexed — FEFO is `ORDER BY expiry_date`), `retestDate?`, `coaDocumentUrl?`. All nullable; the Sprint 7 Line Clearance pilot's existing usage is unaffected.

**The decision rule for "column vs. JSONB attribute":** if a field is ever queried, range-filtered, or drives a business rule (FEFO picking, quality release, "show me all Blue stock"), it is a typed column. If it is purely descriptive and never appears in a `WHERE` clause (fabric composition notes, storage remarks), it goes in `attributes` JSONB — the same escape hatch already used by `Asset.customAttributes` and `TopologyNode.attributes`.

**Why apparel variants cannot be JSONB properties:** "200 units of Blue-Medium, 50 of Red-Large" is two independently picked, reserved, and counted stock positions, not one row with a JSON array. A JSONB field cannot host a foreign key relationship that `StockLot` needs to reference directly.

**Why pharma's regulated fields cannot be JSONB properties either, for the opposite reason:** FEFO picking and quality release are exactly the "queried, business-rule-driven" fields ADR-0017 already mandates as typed columns.

**Why `color`/`size` are named columns, not a generic dimension/EAV table:** a generic `(variantId, dimensionKey, dimensionValue)` table is the same anti-pattern as SAP's Variant Configuration/Classification system (characteristics, classes, object dependencies) — powerful but, per real user reports, requires setup most end users cannot do without specialist help (see ADR-0045). Two named columns are simpler, indexable, and honestly scoped to the common case; a genuinely new dimension is a normal additive-column migration later, not infrastructure to build now.

**Why `StockLot` carries `materialId` (mandatory) + `materialVariantId?` (optional), not a polymorphic FK:** every consumer can always join straight to `MaterialMaster` with zero conditional logic. This mirrors the existing optional-additional-FK idiom (`Component.assetId`, `StockLot.batchId?`), not a new pattern.

## Alternatives considered

- **Single flat table with a JSONB properties bag for everything beyond identity+quantity.** Rejected — fails on both apparel (variants need their own queryable, FK-able rows) and pharma (regulated fields need typed, indexed, validated columns).
- **Separate RM and FG schemas/hierarchies.** Rejected — RM and FG stock share the identical state-machine shape (lot created → located → reserved → moved → consumed/shipped); forking the engine risks behavior drift (e.g., an expiry rule fixed in RM but not FG). One `warehouseType` discriminator instead.
- **Fold `MaterialVariant` color/size into a generic characteristics engine for future-proofing.** Rejected — see above; this is the literal anti-pattern this ADR is designed to avoid.

## Consequences

**Positive**
- One schema serves general manufacturing, apparel, and both pharma verticals with no per-vertical forking.
- FEFO and quality-release rules are native indexed SQL queries, not JSONB deserialization.
- Apparel variant stock is independently trackable from day one.

**Negative / Costs**
- `MaterialVariant.color`/`size` are apparel-shaped by name (intentional, bounded compromise — same kind of vertical-specific naming already accepted in `TopologyNode`'s semantic overloading). A third genuinely-queried variant dimension is a normal future migration, not a structural problem.

## Enforcement

- Schema review: any migration adding a parallel material/variant hierarchy, or adding `dosageForm`/`potencyPercent`/`color`/`size`-equivalent fields to a generic JSONB bag instead of a typed column, is rejected — same review discipline ADR-0017 already applies to topology.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved the Material/StockLot/Variant/Batch schema for multi-vertical RM/FG warehouse operations. |
