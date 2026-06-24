# Sprint 6 Plan — Vendor SLA Contract Credit Engine

**Sprint goal:** Every rented, leased, and AMC asset whose vendor breaches an SLA resolution deadline now automatically earns a monetary credit under the terms of the service contract. Credits are tracked, claimable, and visible to both operations and finance.

**Sprint dates:** 2026-05-26 → 2026-06-08 (2 weeks)

**Owner:** Backend + Web

---

## Background & Motivation

Indian SMB factories often lease or rent equipment under AMC/rental contracts that carry vendor SLA uptime guarantees. When the vendor misses a resolution deadline, the tenant is contractually owed a credit — but without automation this credit is never claimed. Sprint 6 closes that gap end-to-end.

Spec: `docs/architecture/contract-credit-engine.md`

---

## Week 1 — Foundation (COMPLETE — 2026-05-26)

### Domain (`libs/domain/src/interfaces.ts`)
- [x] `ContractCreditModel` enum — `none`, `pro_rata_hours`, `daily_credit_amount`, `percent_of_monthly`, `fixed_per_breach`
- [x] `ContractCreditStatus` enum — `earned`, `claimed`, `applied_to_invoice`, `disputed`, `void`
- [x] `ContractCreditTrigger` enum — `sla_breached`, `downtime_extended`, `manual`
- [x] Credit-policy fields added to `ServiceContract` — `creditModel`, `creditUnitAmount`, `creditCapPerMonth`, `gracePeriodMinutes`
- [x] `ContractCreditEvent` domain model + `CreateContractCreditEventInput`
- [x] `CONTRACT_CREDIT_EVENT_REPOSITORY` DI token + `ContractCreditEventRepository` interface (8 methods)
- [x] 6 new `StandardEventType` entries (`ContractCreditEarned` → `ContractCreditVoid`)

### Infrastructure (`libs/database`)
- [x] `ServiceContractEntity` — 4 new credit-policy columns
- [x] `ContractCreditEventEntity` — full ledger schema, 4 composite indexes, 1 unique partial index
- [x] Migration `1780000000000-AddContractCreditEvent`
- [x] `TypeOrmContractCreditEventRepository` — 8 methods including `sumEarnedInWindow`

### Event bus (`libs/event-bus`)
- [x] 6 topic mappings: `contract.credit.earned`, `.recomputed`, `.claimed`, `.applied`, `.disputed`, `.void`

### Business engine (`libs/billing`)
- [x] `ContractCreditEngine.computeCredit()` — pure, deterministic, no I/O, idempotent
- [x] 4 credit model formulas with annual/quarterly cost normalisation
- [x] Grace period (strict `>`), monthly cap clamping, `InvalidCreditConfigError`
- [x] `CONTRACT_CREDIT_ENGINE_VERSION = 1`, `AVG_HOURS_PER_MONTH = 730`

### Tests
- [x] 23 unit tests — all passing (`libs/billing/src/contract-credit.engine.spec.ts`)
  - Eligibility gates, all 4 models, monthly cap, result envelope, idempotency/recompute path

---

## Week 2 — Orchestration + API + UI (COMPLETE — 2026-05-26)

### Application service (`apps/api/src/modules/contracts/contract-credit.service.ts`)
- [x] `ContractCreditService` implements `OnModuleInit`
- [x] Subscribes to `SlaBreached` → loads asset + contract → `computeCredit` → persists → publishes `ContractCreditEarned`
- [x] Idempotency check: `findOpenForWorkOrder` before create; routes to recompute on duplicate
- [x] Recompute path: `updateForRecompute` + publishes `ContractCreditRecomputed`
- [x] Status transitions: `claim()`, `dispute()`, `voidCredit()` with event publishing
- [x] `manualRecompute()` for admin/test use
- [x] Wired in `app.module.ts` — service provider + `CONTRACT_CREDIT_EVENT_REPOSITORY` useFactory
- [x] Procurement repository mapper extended with 4 credit-policy fields

### REST endpoints (`apps/api/src/modules/contracts/contract-credit.controller.ts`)
- [x] `GET /credits/contract/:contractId` — list with `status`, `from`, `to` filters
- [x] `GET /credits/asset/:assetId` — asset-level history
- [x] `GET /credits/:id` — single credit
- [x] `POST /credits/:id/claim` — `earned → claimed`
- [x] `POST /credits/:id/dispute` — transition to `disputed`
- [x] `POST /credits/:id/void` — transition to `void`
- [x] `POST /credits/:id/recompute` — update breach duration, re-run engine
- [x] `POST /credits/breach` — manual trigger (admin/integration tests)

### API client (`libs/api-client/src/contract-credit.client.ts`)
- [x] `ContractCreditClient` — all 7 endpoints wrapped
- [x] Exported from `libs/api-client` index; `contractCreditClient` instance in `apps/web/src/lib/api.ts`

### Web UI (`apps/web/src/app/contracts/page.tsx`)
- [x] "SLA Credits" section in contract detail slide-out panel
- [x] Auto-loads on contract selection; refresh button
- [x] Per-credit: amount, status badge, breach duration, date
- [x] "Claim" button on `earned` credits

---

## Remaining / Sprint 7 Candidates

| Item | Priority | Notes |
|---|---|---|
| Integration tests — idempotency + tenant isolation | High | Test: same SlaBreached event twice produces 1 credit row, not 2; tenant A cannot see tenant B's credits |
| Asset credit history panel | Medium | Panel on asset detail page showing all credits earned for that asset across contracts |
| Credit claim/dispute modal with notes field | Medium | Full modal with free-text notes; currently claim has no notes input |
| `applied_to_invoice` transition | Medium | Finance wires a credit to a vendor invoice; `POST /credits/:id/apply` with `appliedInvoiceRef` |
| Credit summary on contract KPI cards | Low | Add "₹X earned this month" KPI tile to contracts page header |
| Bulk claim / bulk dispute | Low | Select multiple earned credits and action them in one click |
| Notification on credit earned | Low | WhatsApp / in-app notification to contract manager when credit > ₹500 |
| `SlaBreached` payload enrichment | High | Ensure SLA engine publishes `assetId`, `workOrderId`, `breachMinutes`, `breachStartedAt` in the event payload for the listener to consume automatically |

---

## Architecture Decisions

### Why a pure engine in `libs/billing`?
The credit formula is deterministic math — no I/O. Keeping it in a pure library means:
- It can be unit-tested without a DB or NestJS context
- The application service can call it during both the initial creation and the recompute path without code duplication
- The engine is versioned (`CONTRACT_CREDIT_ENGINE_VERSION`) so persisted rows remain reproducible if the formula changes

### Why idempotency at the work-order level?
`SlaBreached` may fire more than once if the breach extends (e.g., the vendor still hasn't resolved after 8 hours). Rather than blocking duplicate events, the service re-computes with the latest `breachMinutes` and updates the existing row. This means the credit self-corrects over time without manual intervention.

### Why `useFactory` not `useClass` for the repository?
All other repositories in `app.module.ts` receive their TypeORM `Repository<Entity>` via `AppDataSource.getRepository()` in a `useFactory` provider, not via `@InjectRepository`. Matching this pattern avoids the need to register `TypeOrmModule.forFeature()` at the module level and keeps all entity-to-repository wiring in one place.

---

## Files Changed

| File | Change |
|---|---|
| `libs/domain/src/interfaces.ts` | New enums, `ContractCreditEvent`, `ContractCreditEventRepository`, `StandardEventType` entries, credit fields on `ServiceContract` |
| `libs/database/src/entities/contract.entity.ts` | `ServiceContractEntity` extended; `ContractCreditEventEntity` added |
| `libs/database/src/migrations/1780000000000-AddContractCreditEvent.ts` | New migration |
| `libs/database/src/repositories/typeorm-contract-credit-event.repository.ts` | New repository |
| `libs/database/src/repositories/typeorm-procurement.repository.ts` | Mapper extended with credit-policy fields |
| `libs/database/src/index.ts` | New repo exported |
| `libs/event-bus/src/index.ts` | 6 topic mappings added |
| `libs/billing/src/contract-credit.engine.ts` | New pure engine |
| `libs/billing/src/contract-credit.engine.spec.ts` | 23 unit tests |
| `libs/billing/src/index.ts` | Engine re-exported |
| `libs/api-client/src/contract-credit.client.ts` | New API client |
| `libs/api-client/src/index.ts` | Client exported |
| `apps/api/src/modules/contracts/contract-credit.service.ts` | New application service |
| `apps/api/src/modules/contracts/contract-credit.controller.ts` | New REST controller |
| `apps/api/src/app.module.ts` | Service + controller + repo provider registered |
| `apps/web/src/lib/api.ts` | `contractCreditClient` added |
| `apps/web/src/app/contracts/page.tsx` | Credits panel added to slide-out |
| `docs/architecture/contract-credit-engine.md` | Architecture spec |
| `FEATURES.md` | Sprint 6 section added + completed |
