# ADR-0042 — Physical Identifier & Capture-Method Strategy

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** QR/barcode/RFID/NFC identification across Asset Registry, Warehouse, and (future) Visitor Management
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0040](ADR-0040-visitor-management-model.md)

---

## Context

Data capture must support QR/barcode and/or RFID/NFC, selectable per tenant based on which hardware they've actually invested in — a pilot site may have only phone cameras for QR scanning, a flagship distribution center may have RFID gate readers. This is cross-cutting (Warehouse, Asset Registry, and later Visitor Management badges all need it).

## Decision

**Reuse the existing tenant-capability mechanism; do not invent a new settings concept.** `libs/domain/src/capabilities.ts` already declares `CAPABILITY.QR_SCAN`, `CAPABILITY.NFC_SCAN`, `CAPABILITY.RFID_SCAN`, `CAPABILITY.BARCODE_SCAN` under "Asset identification," configurable per tenant via the existing `TenantConfig.capabilities` array, gated by the existing `@RequiresCapability(...)` decorator. **This is precisely the "setting based on client capex"** the requirement calls for — a tenant enables only the capability strings matching hardware it owns, and capture UIs show only the corresponding options.

**The gap closed by this ADR:** `AssetEntity` (`libs/database/src/entities/asset.entity.ts:126-130`) has `qrCode?`/`nfcTag?` columns but no `barcodeValue?`/`rfidTagId?` — meaning two of the four already-declared capabilities have never been usable. Add `barcodeValue?`, `rfidTagId?` (additive, nullable, indexed) to `AssetEntity`, matching the existing column style.

**Identifier placement follows a SKU-level vs. unit-level distinction:**
- **QR/barcode are SKU-level** (the same code printed on every unit of one SKU) → live on `MaterialMaster` (when `hasVariants=false`) or `MaterialVariant` (when `hasVariants=true`): `qrCode?`, `barcodeValue?` (indexed).
- **RFID/NFC are inherently unit-level** (each physical pallet/case/tote gets its own unique chip) → live on `StockLot`: `rfidTagId?`, `nfcTagId?` (indexed). `StockLot` also gets `serializedCode?` for GS1-128-style serialized barcodes unique per saleable unit — the same mechanism pharma serialization/anti-counterfeiting mandates (US DSCSA, EU FMD) require, gained as a structural side-effect at near-zero extra cost.
- **`WarehouseLocation`** gets `locationTagValue?` + `locationTagType?` (`'qr'|'barcode'|'rfid'|'nfc'`) for scan-to-confirm putaway/pick ("scan the bin, then scan the item").
- **`StockMovement`** gets `captureMethod?` (`'qr_scan'|'barcode_scan'|'rfid_scan'|'nfc_scan'|'manual'`) + `capturedTagValue?` — records how each movement was actually captured, distinguishing scanned entries from manual fallback in every audit trail and report. `manual` remains a valid fallback for tenants without scanning hardware, but is always visibly distinguishable.

**Granularity is tenant-level, not site-level, for now.** Every other capability in this registry is tenant-wide; building per-site override granularity (RFID at DC-1 but not Pilot-Site-2) before any real tenant asks for it would repeat the over-engineering trap named in ADR-0045. If needed later, the natural extension is `topologyNode.attributes.enabledTrackingMethods` (the same JSONB escape hatch ADR-0017 already established) — a deferred, cheap extension point.

## Alternatives considered

- **Build a new, dedicated tracking-capability settings table.** Rejected — `TenantConfig.capabilities` already exists, is already wired into menu visibility and `@RequiresCapability` gating, and already declares exactly these four capability strings. A parallel mechanism would duplicate working infrastructure.
- **Site-level capture-method configuration from day one.** Rejected for now — no real multi-site tenant has asked for differentiated capex per site; tenant-level is the right MVP scope.

## Consequences

**Positive**
- Closes a real, pre-existing gap (two declared-but-unusable capabilities on `Asset`).
- New warehouse entities are scan-method-agnostic from day one, supporting QR-only pilot tenants and RFID-equipped flagship sites with the same code.
- Gains a structural head start on pharma serialization compliance (DSCSA/EU FMD) without a separate project.

**Negative / Costs**
- None significant — purely additive columns, reusing existing capability infrastructure.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Specified the identifier/capture-method strategy, reusing the existing `CAPABILITY` registry and closing the `Asset` entity gap. |
