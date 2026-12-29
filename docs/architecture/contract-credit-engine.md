# Contract Credit Engine — Design Spec

**Status**: Proposed
**Owner**: Founder / CTO
**Target window**: Post-Sprint 5 (Month 6 candidate, parallel to anomaly detection work)
**Prereqs**: Sprints 0–5 shipped, contracts module live, SLA engine emitting `sla.breached`

---

## Problem

Customers running rented, leased, or AMC-covered equipment expect the **lessor / AMC vendor** to absorb part of the cost when the vendor breaches their contractual response or resolution SLA.

Today MMS:

- Tracks `Asset.ownership` (owned / rented / leased / franchised / amc) at [`libs/domain/src/interfaces.ts:32-38`](../../libs/domain/src/interfaces.ts).
- Stores `Contract.responseSlaMinutes` and `Contract.resolutionSlaMinutes` at [`apps/web/src/components/contracts/ContractModal.tsx:48-64`](../../apps/web/src/components/contracts/ContractModal.tsx).
- Fires `sla.breached` events from the SLA engine at [`libs/workflow/src/sla.engine.ts`](../../libs/workflow/src/sla.engine.ts).
- Logs downtime events through the OEE module at [`apps/web/src/app/oee/downtime/page.tsx`](../../apps/web/src/app/oee/downtime/page.tsx).

Today MMS does NOT:

- Quantify the rupee cost of a downtime event (no production-loss-per-hour valuation).
- Compute the credit owed when a vendor breaches their contract SLA.
- Show "credits earned" anywhere in the UI (contract page, asset page, GRN history).
- Reconcile credits against the next vendor invoice.

This spec covers the engine, data model, and UI to close that gap.

---

## Goals

1. When a vendor blows their contract SLA on a covered asset, automatically compute the credit owed in INR (or contract currency).
2. Surface those credits on three views: contract detail, asset detail, and the asset's GRN history.
3. Allow finance to mark credits as `claimed`, `applied_to_invoice`, or `disputed`.
4. Keep the calculation deterministic, auditable, and re-runnable (no opaque ML).
5. Stay within the existing repository pattern, tenant-isolation, and event-bus contracts defined in [`AGENTS.md`](../../AGENTS.md).

## Non-goals

- Direct integration with vendor billing systems (manual claim flow is fine for v1).
- Credit calculation for **owned** equipment — credits only apply when `ownership ∈ {rented, leased, amc}` AND an active contract is linked.
- Multi-currency reconciliation against a finance GL — defer to ERP Integration milestone.
- ML-based "predicted credit" — credits are a fixed formula, never inferred.

---

## Design Overview

```text
        ┌──────────────────┐     ┌─────────────────────┐
        │  sla.breached    │────▶│ ContractCreditEngine│
        │  (event bus)     │     │  (libs/billing)     │
        └──────────────────┘     └─────────┬───────────┘
                                            │ writes
                                            ▼
                                   ┌─────────────────────┐
        ┌──────────────────┐       │ contract_credit_    │
        │ downtime.ended   │──────▶│ event (Postgres)    │
        │  (event bus)     │       └─────────┬───────────┘
        └──────────────────┘                 │ reads
                                              ▼
                ┌────────────────────────────────────────────┐
                │ UI surfaces:                               │
                │  • /contracts/[id] — Credits ledger tab    │
                │  • /assets/[id] — Credits summary card     │
                │  • /assets/[id]/grn — GRN history timeline │
                └────────────────────────────────────────────┘
```

A single shared engine (consistent with [`project-ml-architecture`](../../) — one artefact, tenant_id as a feature) consumes two event types and writes one row per credit-earning event.

---

## Domain Model

### New enum: `ContractCreditStatus`

```typescript
export enum ContractCreditStatus {
  Earned = 'earned',
  Claimed = 'claimed',
  AppliedToInvoice = 'applied_to_invoice',
  Disputed = 'disputed',
  Void = 'void',
}
```

### New enum: `ContractCreditModel`

How the contract defines the credit. Stored on the `Contract` entity.

```typescript
export enum ContractCreditModel {
  ProRataHours = 'pro_rata_hours',          // hours_breached × (cost_per_month / avg_hours_per_month)
  DailyCreditAmount = 'daily_credit_amount', // fixed ₹/day of breach
  PercentOfMonthly = 'percent_of_monthly',   // % of cost_per_month per breach event
  FixedPerBreach = 'fixed_per_breach',       // flat amount per breach event
  None = 'none',                             // contract doesn't include credits
}
```

### Extension to `Contract`

Add to existing contract entity:

```typescript
creditModel: ContractCreditModel;            // default: 'none'
creditUnitAmount?: number;                   // ₹/day, ₹ flat, or % depending on model
creditCapPerMonth?: number;                  // optional max credit per billing period
gracePeriodMinutes?: number;                 // breach must exceed this before credit accrues
```

### New entity: `ContractCreditEvent`

```typescript
export interface ContractCreditEvent extends TenantScoped {
  id: string;
  contractId: string;                  // FK → contracts.id
  assetId: string;                     // FK → assets.id (for fast asset filters)
  workOrderId?: string;                // FK → work_orders.id (when triggered by WO SLA)
  downtimeEventId?: string;            // FK → oee_downtime_events.id
  triggerEvent: 'sla_breached' | 'downtime_extended' | 'manual';
  breachStartedAt: Date;
  breachEndedAt?: Date;                // null while breach is still active
  breachMinutes: number;
  creditModel: ContractCreditModel;    // snapshotted at calc time
  creditAmount: number;                // in contract.currencyCode
  currencyCode: string;
  status: ContractCreditStatus;
  notes?: string;
  claimedBy?: string;                  // user id
  claimedAt?: Date;
  appliedInvoiceRef?: string;
  computedAt: Date;
  recomputedAt?: Date;                 // if breach extended and we recomputed
  computationVersion: number;          // engine version that produced this row
}
```

### New table: `contract_credit_event`

Postgres migration (mirrors entity):

```sql
CREATE TABLE contract_credit_event (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  contract_id     uuid NOT NULL REFERENCES contracts(id),
  asset_id        uuid NOT NULL REFERENCES assets(id),
  work_order_id   uuid REFERENCES work_orders(id),
  downtime_event_id uuid REFERENCES oee_downtime_events(id),
  trigger_event   text NOT NULL,
  breach_started_at timestamptz NOT NULL,
  breach_ended_at   timestamptz,
  breach_minutes  integer NOT NULL,
  credit_model    text NOT NULL,
  credit_amount   numeric(14,2) NOT NULL,
  currency_code   char(3) NOT NULL,
  status          text NOT NULL DEFAULT 'earned',
  notes           text,
  claimed_by      uuid,
  claimed_at      timestamptz,
  applied_invoice_ref text,
  computed_at     timestamptz NOT NULL DEFAULT now(),
  recomputed_at   timestamptz,
  computation_version integer NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_credit_tenant_status ON contract_credit_event (tenant_id, status);
CREATE INDEX idx_credit_contract     ON contract_credit_event (contract_id, breach_started_at DESC);
CREATE INDEX idx_credit_asset        ON contract_credit_event (asset_id, breach_started_at DESC);
```

Tenant isolation is enforced at the repository layer per [`AGENTS.md` repository-pattern rules](../../AGENTS.md).

---

## Engine Algorithm

`ContractCreditEngine.handleSlaBreach(event)`:

1. Load the work order → asset.
2. If `asset.ownership ∉ {rented, leased, amc}` → return (not eligible).
3. If `asset.ownershipContractRef` is null → return.
4. Load the contract; if `contract.creditModel === 'none'` → return.
5. Check whether an open credit event already exists for `(contract_id, work_order_id)` — if yes, this is a recompute path (see below).
6. Compute `breachMinutes`:
    - `actualResolutionMinutes - contract.resolutionSlaMinutes` (using business calendar from the existing SLA engine).
    - Subtract `contract.gracePeriodMinutes` (default 0).
    - If ≤ 0 → return.
7. Apply the credit formula:

   ```text
   ProRataHours         credit = (breachMinutes / 60) × (costPerMonth / avgHoursPerMonth)
   DailyCreditAmount    credit = ceil(breachMinutes / (60 × 24)) × creditUnitAmount
   PercentOfMonthly     credit = (creditUnitAmount / 100) × costPerMonth         (once per breach event)
   FixedPerBreach       credit = creditUnitAmount                                 (once per breach event)
   ```

8. Apply `creditCapPerMonth` — query existing earned credits in the current billing period; cap the new credit so total ≤ cap.
9. Insert a row with `status = 'earned'`, `computationVersion = ENGINE_VERSION`.
10. Emit `contract.credit.earned` event for downstream notifications + dashboards.

`avgHoursPerMonth` is a static `730` (365 × 24 / 12), configurable per contract via a future enhancement.

### Recompute path

If the SLA engine emits a follow-up `sla.breached` for the same WO with extended duration, the engine:

1. Loads the existing `ContractCreditEvent` for that `(contract_id, work_order_id)`.
2. Recomputes `breachMinutes` and `creditAmount`.
3. Updates the row in place, sets `recomputedAt = now()`.
4. Emits `contract.credit.recomputed`.

This is idempotent — running the engine N times on the same event produces the same row content. See [`docs/architecture/idempotency.md`](idempotency.md) for the project's idempotency guarantees.

Only a credit with status `earned` follows a repeated breach. A claimed, applied, disputed or void credit stays as it is, and the API logs a warning with its id and status. The status is checked again when the new amount is saved, so a credit claimed in the meantime keeps its claim and its amount. A manual recalculation is not limited by the status.

A claim, a dispute and a void are saved only while the credit still has the status that was read, and they leave the amount alone. Of two changes at the same moment, the second is refused with a message that names the current status.

---

## UI Surfaces

### 1. Contract detail page — "Credits" tab

`apps/web/src/app/contracts/[id]/page.tsx` gets a new tab:

```text
Contract CTR-2026-001 · AMC · Acme Pumps Ltd.

Tabs: Overview · Assets · Credits · Documents

[Credits tab]
  This billing period:   ₹47,500 earned · ₹0 claimed
  Lifetime:              ₹2,18,300 earned · ₹1,45,000 claimed

  Date         Asset      Trigger        Breach    Credit       Status      Action
  2026-05-22   Pump-A12   SLA breach     6h 12m    ₹4,500       Earned      [Claim]
  2026-05-14   Comp-B03   SLA breach     9h 47m    ₹7,000       Claimed     [View]
  …

  [Export CSV]
```

### 2. Asset detail page — "Credits earned" card

`apps/web/src/app/assets/[id]/page.tsx` gets a small card on rented/AMC assets:

```text
  This month       Lifetime
  ₹4,500           ₹38,200
  ────────         ────────
  1 event          12 events
  [View ledger →]
```

### 3. Asset GRN history page — full timeline

New route: `apps/web/src/app/assets/[id]/grn/page.tsx`.

Combines the asset's lifecycle into a single timeline:

```text
2026-03-12  GRN received        Contract CTR-2026-001 starts
2026-03-15  Commissioned        Site B, Line 3
2026-04-02  PM completed
2026-05-14  Downtime 9h 47m    → SLA breach → ₹7,000 credit earned
2026-05-22  Downtime 6h 12m    → SLA breach → ₹4,500 credit earned
2026-09-30  Contract renewal    Auto-renewed for 12 months
…
```

Sourced from: `asset.grnReferenceId`, `contract_credit_event`, `work_orders`, `oee_downtime_events`, `pm_records`.

---

## API Surface

```text
GET    /contracts/:contractId/credits?status=&from=&to=
GET    /assets/:assetId/credits/summary
GET    /assets/:assetId/grn-history
POST   /contracts/credits/:id/claim          { invoiceRef? }
POST   /contracts/credits/:id/dispute        { reason }
POST   /contracts/credits/:id/void           { reason }
POST   /contracts/credits/recompute          { workOrderId | contractId | assetId } (admin only)
```

All endpoints respect tenant scoping from JWT, return `BaseResponse<T>` via the global interceptor, and propagate domain errors per [`ERROR_HANDLING.md`](../../ERROR_HANDLING.md).

---

## Events

```typescript
'contract.credit.earned'      // new credit row created
'contract.credit.recomputed'  // existing row updated due to extended breach
'contract.credit.claimed'     // marked claimed by finance
'contract.credit.applied'     // applied_to_invoice
'contract.credit.disputed'    // disputed status set
'contract.credit.void'        // voided manually
```

Registered alongside the existing `StandardEventType` enum in [`libs/event-bus/src/index.ts`](../../libs/event-bus/src/index.ts).

---

## Feature Flag

Gated behind `contract_credits.enabled` (existing [`libs/feature-flags`](../../libs/feature-flags/src/index.ts)). Default `false` — opt-in per tenant during pilot. Flip to `true` by default after 4 weeks of pilot data.

---

## Edge Cases

| Scenario | Handling |
|---|---|
| Breach spans contract renewal | Split into two rows, one per contract period |
| Asset transferred between sites during breach | Credit attributed to the site at breach start |
| Contract has `creditCapPerMonth` exceeded | New row written with `creditAmount` capped + `notes` explaining cap |
| Asset re-classified from owned → rented mid-breach | Credit accrues only from the moment ownership flipped (event-sourced) |
| Multiple overlapping contracts on one asset | Only the active contract whose `coverage_type` matches the breach type generates credit; ambiguous case raises an alert, no auto credit |
| Vendor disputes the credit | UI flow sets `status = 'disputed'`; row preserved for audit but excluded from claim totals |
| Engine recompute produces a smaller credit than originally written | Allowed — `recomputedAt` set, downstream invoice flow must reconcile |
| `gracePeriodMinutes` exactly equals breach duration | No credit (strict `>`) |

---

## Test Plan

### Unit (engine)
- `pro_rata_hours` with sample contract + breach duration → exact rupee match
- `daily_credit_amount` with partial-day breach → ceiling logic correct
- `percent_of_monthly` produces single row per breach (not duplicated on recompute)
- `creditCapPerMonth` clamps without losing audit trail
- `gracePeriodMinutes` strict inequality

### Integration
- End-to-end: open WO on rented asset → trigger SLA breach → row appears in `contract_credit_event` with correct tenant_id
- Idempotency: re-fire `sla.breached` 5× → exactly one row, with `recomputedAt` updated
- Tenant isolation: tenant A breach cannot read tenant B credits
- Cross-currency: contract in USD on tenant with INR base — `currency_code` snapshotted correctly

### Repository
- Filter by `tenant_id` enforced on every read path (smoke test from `tenant-isolation-extended.integration.ts` pattern)

### UI
- Credits ledger renders empty state cleanly for a brand-new contract
- Claim flow updates row + emits event
- GRN timeline merges three event sources in chronological order

---

## Rollout Plan

1. **Week 1**: Domain types, migration, engine + unit tests behind `contract_credits.enabled = false`.
2. **Week 2**: Wire engine to event bus, integration tests, finance-side claim endpoints.
3. **Week 3**: Contract Credits tab + Asset Credits card UI; ship internally.
4. **Week 4**: Enable for 1 Vizag pilot tenant with active AMCs; verify credits match manual finance calc on at least 5 historical breaches.
5. **Week 5**: Enable broadly; add to onboarding wizard "do you have AMC contracts?" step that turns on credit tracking.

---

## Open Questions

1. **Does the credit currency follow the contract or the tenant base?** Spec assumes contract currency; finance team needs to confirm reporting needs.
2. **Should `avgHoursPerMonth` be calendar-driven or a flat 730?** Flat for v1; revisit if a tenant complains.
3. **Auto-claim policy** — should claims auto-fire on month-end, or always require finance to confirm? Default to manual claim for v1.
4. **GRN history page** — separate route or tab on asset detail? Spec proposes separate route for shareability with vendor.

---

## References

- [`AGENTS.md`](../../AGENTS.md) — architecture and tenant-isolation rules
- [`ERROR_HANDLING.md`](../../ERROR_HANDLING.md) — error propagation contract
- [`libs/workflow/src/sla.engine.ts`](../../libs/workflow/src/sla.engine.ts) — upstream SLA breach source
- [`libs/domain/src/interfaces.ts`](../../libs/domain/src/interfaces.ts) — `Asset`, `AssetOwnership`, `Contract`
- [`docs/architecture/idempotency.md`](idempotency.md) — idempotency contract this engine must honour
- [`docs/roadmap/months-4-9.md`](../roadmap/months-4-9.md) — broader roadmap for fit
