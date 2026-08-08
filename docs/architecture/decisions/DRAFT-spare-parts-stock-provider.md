# DRAFT — Spare-Parts Stock Provider (dual-mode: internal warehouse OR external SAP/WMS)

> **Status: DRAFT, not an ADR yet.** Per ADR-0055's architecture freeze, this is a design captured ahead of need; it is promoted to ADR-0056 only when a pilot customer triggers it (either kind — see promotion triggers at the bottom). Parked in `feature_graveyard.md` until then.

## Context

Two sales realities drive one design:

1. **Customer opts into our warehouse module** → spare parts should live on the warehouse spine (`MaterialMaster`/`StockLot`/`StockMovement`) — one stock ledger, one quality-status model, one scan flow. Today they don't: `SparePart.currentStock` is a separately maintained counter (`libs/domain/src/interfaces.ts` ~L1400), the exact anti-pattern ADR-0038 rejects.
2. **Customer already runs SAP or another WMS/ERP** → we sell **MMS only** (the Hetero-style department-level pilot in the GTM plan). Spare-parts *stock-keeping* must then delegate to their system; asking a stores team to double-enter stock in two systems kills the deal.

Today's module can do neither cleanly: there is no receive (GRN) endpoint (`restock()` exists in `libs/inventory` but is unexposed), no indent **issue** transition (enum has `Issued`; no code path sets it), and **no return flow at all** — neither unused-quantity return nor the removed/defective old part (core return, scrap-vs-refurbish disposition).

## Decision

Introduce one pure port in `libs/domain` — **`SparePartsStockProvider`** — and route every stock-quantity mutation in the spare-parts flows through it. Three implementations, selected **per tenant**:

| Mode | Tenant signal | Backing store |
| --- | --- | --- |
| `standalone` (default, = today) | neither signal below | `SparePart.currentStock` counter (unchanged behavior) |
| `internal_warehouse` | `CAPABILITY.WAREHOUSE` enabled | warehouse spine: lots + append-only movements |
| `external_erp` | new `CAPABILITY.SPARE_PARTS_ERP` + connector config | customer's SAP/WMS via `libs/integration` `Connector` |

Selection is a request-scoped factory keyed off `TenantConfig.capabilities` — the same mechanism every other per-tenant behavior switch already uses. No new settings machinery.

### The port (sketch)

```ts
// libs/domain — pure, no framework imports
export interface SparePartsStockProvider {
  getStock(partRef: PartStockRef): Promise<PartStockSnapshot>;          // qty + asOf timestamp
  receive(cmd: ReceivePartCmd): Promise<StockOpResult>;                 // GRN / restock
  issue(cmd: IssuePartCmd): Promise<StockOpResult>;                     // against WO/task reference
  returnUnused(cmd: ReturnUnusedCmd): Promise<StockOpResult>;
  returnDefective(cmd: ReturnDefectiveCmd): Promise<StockOpResult>;     // removed old part → held stock
  supports(op: SparePartsStockOp): boolean;                             // capability discovery per backend
}
```

Every command carries `idempotencyKey`, `referenceType`/`referenceId` (e.g. `work_order`/WO id — the same generic-reference idiom `StockMovement` already uses), and `capturedBy`. `supports()` exists because external ERPs differ (some can't model held/blocked stock or reservations); the UI degrades feature-by-feature instead of forking per backend.

### What stays in MMS in **all** modes (the moat)

Indent lifecycle + approvals; per-WO/per-asset cost (`unitCostAtTimeOfUse`); the **defective-part disposition record** (scrap / refurbish / warranty-claim, with `libs/evidence` photo hashes and audit-ledger rows); low-stock alerting policy; AI parts recommendation. Only *quantities and their movements* delegate to the provider. GxP/audit is our job even when SAP holds the stock.

## The five flows

**A. Receive (GRN)** — storekeeper action or PO-receipt hook → `provider.receive`.
*internal:* warehouse goods-receipt opens a lot (`receipt` movement). *external:* post goods receipt to ERP (SAP MM: mvmt 101), update shadow cache. *standalone:* `adjustStock(+qty)` — finally exposed as an endpoint with history.

**B. Indent → issue** — technician requests (exists) → supervisor approves (exists) → **new issue step**: storekeeper issues → `provider.issue(ref: work_order)` → sets `PartsIndentStatus.Issued` + `quantityIssued`.
*internal:* `consume` movement against the lot. *external:* SAP goods issue to order/cost object (mvmt 261).

**C. Direct usage during task** — today's `logUsage` flow, with the stock deduction routed through `provider.issue` instead of touching the counter directly. Cost capture unchanged.

**D. Return unused quantity** — issued 4, used 3 → `provider.returnUnused(1)`.
*internal:* `return` movement back to the lot/location. *external:* SAP return (262/122 family). Nets `quantityIssued` down on the indent.

**E. Defective removed part (core return)** — on task completion the technician logs the removed part (mobile, optional photo evidence) → `provider.returnDefective` with `disposition: 'pending'`.
*internal:* opens a **new lot with `qualityStatus: 'blocked'`** at a repair/scrap location — the warehouse quality machinery already models "unusable until dispositioned"; later disposition = quality-status transition + `scrap` movement or return-to-service. *external:* post to ERP blocked stock if `supports('held_stock')`, else record MMS-side only and flag for the stores team. In **every** mode the disposition decision + evidence + audit rows live in MMS (see moat above).

## Mobile / offline / reliability

Flows B–E ride the existing mobile offline event-store + sync engine; provider calls happen server-side on sync replay, keyed by the command's `idempotencyKey` (repo-standard idempotency conventions). External-mode outbound calls use the existing connector retry/reliability machinery (`libs/integration/src/connector-reliability.ts`); the MMS-side **shadow stock cache** is display-only, stamped "as of last sync", never authoritative.

## Rollout order (each step independently shippable)

1. **Extract the port + `StandaloneProvider`** wrapping today's counter — pure refactor, zero behavior change.
2. **Close the CMMS gaps on the port**: expose receive, issue, return-unused, return-defective endpoints + mobile screens. This fixes today's missing flows for *every* customer regardless of backend. (Also fix the hardcoded `consumptionMtd = 450` stub in `inventory.service.ts` while in there.)
3. **`InternalWarehouseProvider`**: seed a "Spare Parts / MRO" `MaterialCategory` per tenant, additive `materialId?` FK on `SparePart` linking it to a `MaterialMaster` row (fields map ~1:1: partNumber→materialCode, unitOfMeasure→baseUnitOfMeasure, reorderPoint/preferredVendorId already align). No `MaterialType` enum change needed.
4. **`ExternalErpProvider` + first connector (SAP)** — built only against a real customer's landscape (2-Customer Rule); the port makes this a connector-mapping exercise, not an architecture change.

## Explicitly not built now

SAP connector before a signed SAP-shop pilot; reservations/allocations on spare parts; vendor repair-loop tracking (send-out/receive-back refurbishment logistics); serialized/rotable asset-parts (motor S/N swapped between machines — that's asset-registry territory); any UI for choosing providers per site (tenant-level only, same stance as ADR-0042).

## Promotion triggers

- A pilot on **our warehouse** wants unified spare-parts stock → build steps 1–3.
- An **SAP/WMS-shop** pilot signs for MMS-only → build steps 1, 2, 4.
Either promotes this DRAFT to **ADR-0056** with the specifics of that customer filled in.
