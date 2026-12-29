# AIOpsXpert Feature Tracker

This file tracks what is built and what is validated, feature by feature. The order of work is set by the open GitHub issues and [ADR-0055](docs/architecture/decisions/ADR-0055-delivery-discipline-architectural-freeze.md), not by this file; priority and phase labels inside its older sections are historical. The domain reference is [docs/product/aiopsxpert-spec.md](docs/product/aiopsxpert-spec.md).

This tracker now includes test and validation requirements for every feature before final completion. A feature should only be considered fully complete after:
- unit tests are written and passing,
- integration flows are verified,
- sanity/smoke validation is performed,
- system and end-to-end scenarios are covered where applicable.

## Mandatory Architecture & Implementation Gate

Every agent and engineer must follow the repository-wide instructions in `AGENTS.md` before implementing any item in this tracker. A feature cannot be marked complete unless it preserves framework/ORM independence and passes the architecture checks below.

Required implementation flow:

```text
Controller / API adapter
  -> Application service, orchestration only
  -> libs/workflow, libs/assignment, libs/audit, libs/integration, or another pure business engine
  -> Domain repository interface from libs/domain
  -> Infrastructure repository implementation from libs/database or another adapter lib
  -> PostgreSQL or another external system
```

Mandatory rules for every feature:
- [ ] Business logic lives in pure domain/business libraries, not controllers, framework services, or infrastructure repositories
- [ ] Controllers and API services only orchestrate input, engine calls, repository calls, event publishing, and response mapping
- [ ] Domain and business libraries contain no TypeORM, NestJS, HTTP, Kafka, Redis, filesystem, or database-specific types
- [ ] Domain repository interfaces are defined in `libs/domain` with domain-specific methods, not generic persistence leakage
- [ ] TypeORM implementations stay in `libs/database` and map infrastructure entities to domain models explicitly
- [ ] Generic/base repositories are used only as infrastructure helpers behind domain-specific repository implementations
- [ ] API DTOs and response contracts stay in `libs/api-contracts`; domain models do not depend on API DTOs
- [ ] Cross-cutting infrastructure such as event bus, integration connectors, logging, and persistence is accessed through abstractions
- [ ] Code follows SOLID, DRY, KISS, YAGNI, Tell Don't Ask, high cohesion, low coupling, and dependency inversion
- [ ] New domain behavior, repository contracts, public DTOs/events, and validation scenarios are documented
- [ ] Tests cover pure business rules without requiring NestJS or TypeORM, plus adapter/integration behavior where applicable

Forbidden implementation shortcuts:
- [ ] No generic repository misuse in domain/application code
- [ ] No TypeORM leakage into domain or business libraries
- [ ] No business logic embedded in controllers, NestJS services, or TypeORM repositories
- [ ] No tight coupling between modules, frameworks, ORMs, or external systems

## Quality Validation Checklist

- [ ] Unit test coverage for domain models, business engines, and utility helpers
- [ ] Integration test coverage for API controllers, service flows, and persistence interactions
- [ ] Sanity checks for mobile/QR behavior, offline sync, and edge workflows
- [ ] Smoke tests for key end-user flows such as work order lifecycle, assignment, reassignment, approval, and inspection
- [ ] System tests for concurrency, reassignment, SLA alerting, audit trail, and event pipeline behavior
- [ ] End-to-end tests spanning API, dashboard, mobile sync, and event integration
- [ ] Test automation and CI gating for all new feature branches
- [ ] Documentation of test scenarios, expected outcomes, and pass/fail criteria

## Role Architecture & Screen Segregation

> **Architecture boundary:** Permissions, role types, screen access, and menu visibility are owned by the **centralized IAM system** and delivered to AIOpsXpert via JWT claims. AIOpsXpert only renders layouts based on IAM-provided permissions and manages **business-logic-dependent assignment rules** (skills, load balancing, asset-category matching). AIOpsXpert does NOT define or manage permissions.

### 3-Layer Role Architecture

| Layer | Owner | Storage | Purpose |
|---|---|---|---|
| **Role Types** (raiser, executor, approver, planner, viewer, external) | IAM | JWT claims | Controls permissions — what actions a user can perform. Comes from IAM. |
| **Designations** (Mechanic, Fitter, Foreman, Calibration Specialist, etc.) | AIOpsXpert | DB (tenant master data) | Tenant-configurable job titles. Seeded per `industry_type` on onboarding. Used for display and assignment grouping. |
| **Skills + Assignment Rules** (electrical, welding, plc_programming + matching strategies) | AIOpsXpert | DB (tenant master data) | Tenant-configurable skill catalog and assignment rule engine. Controls WHO gets assigned WHAT based on asset category skill requirements. |

### Role Type Summary (from IAM)

| Role Type | Who | Primary Device | Can Do |
|---|---|---|---|
| `raiser` | Supervisor, Operator, anyone reporting issues | 📱 Mobile | Create work requests/tickets via QR scan or manually |
| `executor` | Mechanic, Electrician, Technician, Vendor Tech | 📱 Mobile | Accept tasks, start work, log parts, upload photos, complete tasks |
| `approver` | Supervisor, Manager, Finance | 📱 Mobile + 💻 Web | Approve/revoke completed work, approve indents/invoices |
| `planner` | Manager, Foreman, Dispatcher | 💻 Web + 📱 Mobile | Triage requests, create WOs, assign/reassign tasks, schedule PM |
| `viewer` | Finance, Read-only users | 💻 Web | View dashboards, reports, KPIs (read-only) |
| `external` | Vendor, Contractor | 💻 Web + 📱 Mobile | View contracts, raise invoices, execute assigned tasks |

### Persona → Role Type → Screen Mapping

**Persona 1: Mechanic / Technician / Electrician / Maintenance Engineer — 📱 Mobile**
- IAM Role Types: `[executor]`
- AIOpsXpert Designation: Dynamic per tenant (e.g., "Fitter", "Electrician", "Calibration Tech")
- [x] Mobile: View assigned tickets and accept — WorkOrderList + TaskExecution screens
- [x] Mobile: View breakdown details and request parts — PartsIndent screen
- [x] Mobile: Start work by scanning asset QR code — QR scanner integrated
- [x] Mobile: Complete work with images and comments — TaskExecution screen
- [x] Mobile: Execute task checklists step-by-step — TaskExecution screen
- [x] Mobile: Offline task execution and sync — offline store + sync engine with specs

**Persona 2: Supervisor (Breakdown Raiser) — 📱 Mobile**
- IAM Role Types: `[raiser, approver]`
- AIOpsXpert Designation: Dynamic (e.g., "Line Supervisor", "Shift Incharge")
- [x] Mobile: Raise ticket by scanning asset QR code — RaiseBreakdown screen + QR scanner
- [x] Mobile: Raise ticket manually with images and comments — RaiseBreakdown screen
- [x] Mobile: View breakdown details assigned for approval — Review screen
- [x] Mobile: Approve or revoke (not fixed) tickets — Review screen
- [x] Mobile: View own raised tickets and status — MyRaisedTickets screen

**Persona 3: Manager / Admin / Facility Manager — 💻 Web + 📱 Mobile (Quick Approvals)**
- IAM Role Types: `[approver, planner, viewer]`
- AIOpsXpert Designation: Dynamic (e.g., "Maintenance Manager", "Plant Manager")
- [x] Web: View all tickets dashboard with MTTR, MTBF, Asset Value KPIs — 2nd KPI row on dashboard page (H1)
- [x] Web: Receive L3 escalation alerts based on SLA time expiry — EscalationAlertBanner polls every 60s
- [x] Web: View technician/mechanic availability and utilization — UtilizationWidget on workforce page, GET /workforce/utilization endpoint (H2)
- [x] Web: Reassign tickets to senior mechanics / foreman / lead technicians — POST /tasks/:taskId/reassign wired
- [x] Web: View machine breakdown and maintenance history; decide on postmortem / scrapping — PostmortemModal + POST /assets/:id/decisions (H3)
- [x] Mobile: Quick approvals companion — QuickApprovalsScreen (acknowledge/reject/convert)
- [x] Mobile: Summary reports view — SummaryReportsScreen (6 KPI tiles + insight cards)

**Persona 4: Senior Mechanic / Foreman / Lead Technician — 📱 Mobile + 💻 Web**
- IAM Role Types: `[executor, raiser, planner]`
- AIOpsXpert Designation: Dynamic (e.g., "Senior Fitter", "Foreman", "Lead Electrician")
- [x] Mobile: View and execute assigned/escalated tickets (same as executor) — TaskExecution screen
- [x] Mobile: Reassign tickets marked "unable to fix" by mechanics — Reassign screen
- [x] Mobile/Web: Raise indent for parts — PartsIndent screen
- [x] Web: Bulk reassignment view — bulk-reassign/page.tsx production-grade

**Persona 5: Vendor / Contractor — 💻 Web + 📱 Mobile**
- IAM Role Types: `[external]`
- AIOpsXpert Designation: Dynamic (e.g., "HVAC Vendor Tech", "AMC Contractor")
- [x] Web: View contracts and contract details — contracts/page.tsx production-grade
- [ ] Web: Raise invoices against contracts
- [x] Web: View invoice status — invoices/page.tsx production-grade
- [x] Mobile: View and execute assigned work orders — WorkOrderListScreen vendor-mode (H5)

**Persona 6: Finance — 💻 Web**
- IAM Role Types: `[viewer, approver]` (with cost-view permission from IAM)
- AIOpsXpert Designation: Dynamic (e.g., "Accounts Payable", "Finance Officer")
- [ ] Web: View and approve invoices
- [ ] Web: Process payments
- [ ] Web: View payment history and financial reports

### Dynamic Assignment Rules (AIOpsXpert Business Logic)

AIOpsXpert owns the assignment rule engine — configurable per tenant:

- [x] `AssignmentRule` domain model with conditions and strategy — defined in `libs/domain`
- [x] `Skill` and `UserSkill` domain models with proficiency levels — defined in `libs/domain`
- [x] `AssetCategorySkillRequirement` domain model — defined in `libs/domain`
- [x] `Designation` domain model (tenant-configurable job titles) — defined in `libs/domain`
- [x] Repository interfaces for all new models — defined in `libs/domain`
- [x] TypeORM entities for Designation, Skill, UserSkill, AssetCategorySkillRequirement, AssignmentRule — implemented in `libs/database`
- [x] Repository implementations — implemented in `libs/database` (typeorm-designation, typeorm-skill, typeorm-assignment-rule)
- [x] REST endpoints for Designation and Skill CRUD — implemented in `apps/api/modules/workforce`
- [x] REST endpoints for Assignment Rule CRUD — implemented in `apps/api/modules/workforce`
- [x] Assignment engine refactor to load rules from DB and evaluate dynamically
- [x] FIFO fallback when no assignment rule matches
- [ ] Expired certification behavior configurable per tenant (block vs warn) — pending
- [ ] Industry-specific seed templates for designations + skills on tenant onboarding — pending
- [x] Web UI: Designation management page — implemented in `apps/web/src/app/settings/designations`
- [x] Web UI: Skill catalog and user-skill mapping — implemented in `apps/web/src/app/settings/skills`
- [x] Web UI: Assignment rule builder (conditions → strategy) — COMPLETED

## Core Platform Features

Each feature is tracked by explicit implementation artifacts so any new engineer or agent can see what is complete versus pending.

- [ ] Asset system
  - [ ] `AssetCategory`
    - [x] domain model defined in `libs/domain`
    - [x] TypeORM entity defined in `libs/database`
    - [x] API contract defined in `libs/api-contracts`
    - [x] NestJS REST endpoints added in `apps/api`
    - [x] Next.js dashboard fetch and view added in `apps/web`
    - [x] mobile fetch stub added in `apps/mobile`
    - [x] unit tests added for service validation
    - [ ] integration tests for controller/API pending
    - [ ] end-to-end validation pending
  - [ ] `Asset` (Universal)
    - [x] domain model defined in `libs/domain`
    - [x] TypeORM entity defined in `libs/database`
    - [ ] API contract definitions pending
    - [ ] REST endpoints pending
    - [ ] UI/mobile integration pending
    - [ ] tests pending
  - [ ] `VehicleProfile` & `MachineProfile` (Extension Profiles)
    - [x] domain model defined in `libs/domain`
    - [ ] TypeORM entity pending
    - [ ] APIs & UI pending
  - [ ] `AssetTransferLog`
    - [x] domain model defined in `libs/domain`
    - [ ] TypeORM entity & logic pending
  - [ ] `DowntimeRecord`
    - [x] domain model defined in `libs/domain`
    - [ ] TypeORM entity & metrics logic pending
  - [ ] `Component`
    - [x] domain model defined in `libs/domain`
    - [x] TypeORM entity defined in `libs/database`
    - [ ] APIs & UI pending
- [x] Vendor & Service Contract Management
  - [x] `Vendor` & `ServiceContract`
    - [x] domain models defined in `libs/domain`
    - [x] TypeORM, APIs, and WO auto-check completed
- [x] Contract Credit Engine (Sprint 6 — Vendor SLA Credit Tracking)
  > **Why:** Rented, leased, and AMC assets often carry vendor SLA uptime guarantees. When the vendor breaches their SLA, the tenant is owed a monetary credit. Without automated credit calculation and tracking, tenants lose credits they are contractually entitled to — directly impacting ROI on maintenance contracts.
  >
  > **Spec:** `docs/architecture/contract-credit-engine.md`

  - [x] **Domain layer** (`libs/domain`)
    - [x] `ContractCreditModel` enum — `none`, `pro_rata_hours`, `daily_credit_amount`, `percent_of_monthly`, `fixed_per_breach`
    - [x] `ContractCreditStatus` enum — `earned`, `claimed`, `applied_to_invoice`, `disputed`, `void`
    - [x] `ContractCreditTrigger` enum — `sla_breached`, `downtime_extended`, `manual`
    - [x] Credit-policy fields added to `ServiceContract` interface — `creditModel`, `creditUnitAmount`, `creditCapPerMonth`, `gracePeriodMinutes`
    - [x] `ContractCreditEvent` domain model — full ledger row with breach, credit, status, claim, and audit fields
    - [x] `CreateContractCreditEventInput` DTO
    - [x] `CONTRACT_CREDIT_EVENT_REPOSITORY` DI token (Symbol)
    - [x] `ContractCreditEventRepository` interface — `create`, `findById`, `findOpenForWorkOrder`, `listByContract`, `listByAsset`, `sumEarnedInWindow`, `updateStatus`, `updateForRecompute`, `updateEarnedForRecompute`
    - [x] 6 new `StandardEventType` entries — `ContractCreditEarned`, `ContractCreditRecomputed`, `ContractCreditClaimed`, `ContractCreditApplied`, `ContractCreditDisputed`, `ContractCreditVoid`
  - [x] **Infrastructure layer** (`libs/database`)
    - [x] `ServiceContractEntity` extended with 4 credit-policy columns (`credit_model`, `credit_unit_amount`, `credit_cap_per_month`, `grace_period_minutes`)
    - [x] `ContractCreditEventEntity` — new TypeORM entity with full ledger schema, 3 composite indexes, 1 unique partial index for WO-level idempotency
    - [x] Migration `1780000000000-AddContractCreditEvent` — `ALTER TABLE service_contract`, `CREATE TABLE contract_credit_event`, all indexes
    - [x] `TypeOrmContractCreditEventRepository` — full implementation including `sumEarnedInWindow` via QueryBuilder + `COALESCE SUM`
    - [x] `CONTRACT_CREDIT_EVENT_REPOSITORY_PROVIDER` DI binding
  - [x] **Event bus** (`libs/event-bus`)
    - [x] 6 topic mappings — `contract.credit.earned`, `contract.credit.recomputed`, `contract.credit.claimed`, `contract.credit.applied`, `contract.credit.disputed`, `contract.credit.void`
  - [x] **Business engine** (`libs/billing`) — `ContractCreditEngine`
    - [x] `computeCredit()` — pure, deterministic, no I/O; idempotent on fixed inputs
    - [x] `pro_rata_hours` — monthly cost ÷ `AVG_HOURS_PER_MONTH (730)` × breach hours
    - [x] `daily_credit_amount` — `Math.ceil(breachMinutes / 1440)` days × unit amount
    - [x] `percent_of_monthly` — `creditUnitAmount%` of normalised monthly cost
    - [x] `fixed_per_breach` — flat `creditUnitAmount` per breach event
    - [x] Grace period enforcement (strict `>` inequality), monthly cap clamping with `cappedByMonthly` flag
    - [x] `InvalidCreditConfigError` for misconfigured contracts; `CONTRACT_CREDIT_ENGINE_VERSION = 1`
    - [x] Annual and quarterly cost normalisation via `toMonthlyCost()`
  - [x] **Unit tests** — 23 tests, all passing (`libs/billing/src/contract-credit.engine.spec.ts`)
    - [x] Eligibility gates: ownership, contract mismatch, credit model none, zero breach, grace period boundary
    - [x] All 4 credit model formulas, including annual cost normalisation and partial-day ceiling
    - [x] Monthly cap: clamp to headroom, `cap_already_reached`, no false flag when under headroom
    - [x] Result envelope: version stamp, currency defaults to INR
    - [x] Idempotency / recompute path: deterministic output, larger credit on extended breach
  - [x] **Contract of an asset** (`apps/api/src/modules/masters/asset-contract.service.ts`, #395) — `PUT /assets/:id/contract` behind `settings:manage`: sets the ownership and the linked contract, one audit row per change; unit- and integration-tested. The form is pending (#396)
  - [x] **Checks before a contract is saved** (`service-contract.dto.ts`, `libs/billing/src/contract-terms.rules.ts`, `procurement.service.ts`, #543) — known types, amounts and dates that the database can hold, an end that is not before the start, a percentage of at most 100, a vendor of the tenant; unit-tested, and tested over HTTP
  - [x] **Application service** (`apps/api/src/modules/contracts/contract-credit.service.ts`)
    - [x] `ContractCreditService` — `OnModuleInit` subscribes to `SlaBreached`; loads asset + contract; runs engine; persists; publishes `ContractCreditEarned`
    - [x] Idempotency: `findOpenForWorkOrder` check before create — re-routes to recompute path on duplicate; a credit that is no longer `earned` stays unchanged
    - [x] Recompute path: re-runs engine, calls `updateEarnedForRecompute`, which saves only while the credit is still earned (#421), publishes `ContractCreditRecomputed`
    - [x] Status transitions: `claim()`, `dispute()`, `voidCredit()` — validate current status, update, publish event
    - [x] `manualRecompute()` — admin/test path for updating breach duration post-hoc
    - [x] Wired in `app.module.ts` — `ContractCreditService` provider + `CONTRACT_CREDIT_EVENT_REPOSITORY` useFactory
    - [x] `TypeOrmContractCreditEventRepository` constructor fixed to match `useFactory` pattern; exported from `libs/database`
    - [x] `typeorm-procurement.repository.ts` mapper extended with 4 credit-policy fields
  - [x] **REST endpoints** (`apps/api/src/modules/contracts/contract-credit.controller.ts`)
    - [x] `GET /credits/contract/:contractId` — list with optional `status`, `from`, `to` query filters
    - [x] `GET /credits/asset/:assetId` — asset-level credit history
    - [x] `GET /credits/:id` — single credit event
    - [x] `POST /credits/:id/claim` — transition `earned → claimed`
    - [x] `POST /credits/:id/dispute` — transition to `disputed`
    - [x] `POST /credits/:id/void` — transition to `void`
    - [x] `POST /credits/:id/recompute` — manual recompute with updated breach duration
    - [x] `POST /credits/breach` — manual breach trigger (admin / integration test use)
    - [x] `ContractCreditController` registered in `app.module.ts`
  - [x] **API client** (`libs/api-client/src/contract-credit.client.ts`)
    - [x] `ContractCreditClient` — all 7 endpoints wrapped; exported from `libs/api-client`
    - [x] `contractCreditClient` instance added to `apps/web/src/lib/api.ts` and `ALL_CLIENTS` list
  - [x] **Web UI** (`apps/web/src/app/contracts/page.tsx`)
    - [x] "SLA Credits" section added to contract detail slide-out panel
    - [x] Loads credits automatically on contract selection; refresh button
    - [x] Per-credit row: amount, status badge, breach duration, date
    - [x] "Claim" button on `earned` credits with immediate UI refresh
  - [ ] Integration tests — idempotency + tenant isolation pending
- [x] Work order system
  - [x] `WorkOrder`, `WorkOrderAsset`, `WorkOrderHistory` domain models defined
  - [x] API routes exist for work order lifecycle and inspection
  - [x] persistence layer wiring to TypeORM completed
  - [x] dashboard UI integration — web pages (list/detail/create) implemented
  - [x] the work-order list shows type and site, a failed load and an empty list (#312); unit-tested, tried in a browser
  - [x] mobile integration — 7 work-order screens shipped (TaskExecution, RaiseBreakdown, Reassign, Review, PartsIndent, MyRaisedTickets, WorkOrderList) + QR scanner
  - [ ] Breakdown reasons (epic #70, story #75): a tenant-managed list of reasons, one recorded on each breakdown
    - [x] `BreakdownReason` domain model, repository interface and `WorkOrder.breakdownReasonId` in `libs/domain` (#78)
    - [x] request and response DTOs in `libs/api-contracts` (#79)
    - [x] `breakdown_reason` table, `work_order.breakdown_reason_id` and TypeORM repository in `libs/database` (#80); tenant isolation integration-tested
    - [x] two users changing the list at the same moment (#154): the one who loses gets a validation error (name taken) or a version conflict instead of a 500; integration-tested
    - [x] rules in `libs/workflow/src/breakdown-reason.rules.ts` (#81): unique names per tenant ignoring case, stale edits refused, only active reasons on breakdowns, history row per recording; completion accepts a picked reason or the old free text; unit-tested
    - [x] list API in `apps/api/src/modules/breakdown-reason` (#82): `GET /breakdown-reasons` for pickers; `GET`, `POST` and `PATCH /settings/breakdown-reasons` behind `settings:manage`; one audit row per change; unit-tested
    - [x] recording a reason on raise and on completion in `WorkOrderService` (#83): validated through `recordBreakdownReason`, with a history row and an audit row; the work-order detail returns `breakdownReasonName`; unit-tested
    - [x] `BreakdownReasonClient` and `breakdownReasonName` on `WorkOrderDetail` in `libs/api-client` (#84); unit-tested
    - [x] settings screen at `/settings/breakdown-reasons` (#85): add, rename, deactivate and reactivate; reloads a reason that someone else changed; form rules unit-tested, screen checked by hand in a browser
    - [x] work-order page shows the picked reason or "Unspecified", and the old free text as notes (#86); checked by hand in a browser
  - [ ] SLA targets for breakdowns (epic #70, story #76): each tenant sets a response and a repair target in minutes per work-order priority
    - [x] `BreakdownSlaTarget` domain model, repository interface and token in `libs/domain` (#87); type-checked
    - [x] request and response DTOs in `libs/api-contracts` (#88): whole minutes up to 30 days, one target per priority; unit-tested
    - [x] `breakdown_sla_target` table and TypeORM repository in `libs/database` (#89): one target per tenant and priority, all-or-nothing saves, stale edits refused; tenant isolation integration-tested
    - [x] two users saving the first target of a priority at the same moment (#215): the one who loses gets a version conflict instead of a 500; integration-tested
    - [x] rules in `libs/workflow/src/breakdown-sla.rules.ts` (#90): past SLA when the response or the repair target is exceeded, never without a target; stale edits refused; unit-tested
    - [x] API in `apps/api/src/modules/breakdown-sla` (#91): `GET` and `PUT /settings/breakdown-sla-targets` behind `settings:manage`; one audit row per saved target; unit-tested
    - [x] the targets and their audit rows are saved together or not at all (#217); unit-tested
    - [x] `BreakdownSlaClient` in `libs/api-client` (#92): lists and saves the tenant's breakdown SLA targets; unit-tested
    - [x] settings screen at `/settings/breakdown-sla` (#93): edits one priority at a time, reloads the targets when someone else changed them; form rules unit-tested, screen checked by hand in a browser
  - [ ] Breakdown Control Center (epic #70, story #77): breakdown KPIs and filters, limited to the user's sites
    - [x] `resolveSiteScope` in `libs/auth/src/site-scope.ts` (#96): the sites a request may see, never more than the user's own; unit-tested
    - [x] read model, site scope and `BreakdownAnalyticsRepository` interface in `libs/domain/src/breakdown-analytics.ts` (#94); type-checked
    - [x] `TypeOrmBreakdownAnalyticsRepository` in `libs/database` (#101): loads breakdowns with their assets and assignments in three queries, and the filter options, limited to the tenant and the user's sites; covered by database integration tests
    - [x] KPIs in `libs/workflow/src/breakdown-metrics.ts` (#99): counts, downtime, mean time to respond and to repair, past SLA; exact minutes, open breakdowns measured to server time; unit-tested
    - [x] `resolveBreakdownPeriod` in `libs/workflow/src/breakdown-period.ts` (#97): presets and custom dates by the tenant's calendar, at most 92 days; unit-tested
    - [x] query, summary and filter-option DTOs in `libs/api-contracts/src/dto/breakdown-control-center.dto.ts` (#95); unit-tested
    - [x] classification, technician and filters in `libs/workflow/src/breakdown-filters.ts` (#98): draft and cancelled left out, technician is the latest assignee; unit-tested
    - [x] `BreakdownControlCenterClient` in `libs/api-client` (#103): summary and filter options; unit-tested
    - [x] `GET /breakdown-control-center/summary` and `/filter-options` (#102): behind `breakdown-control-center:read`, limited to the tenant and the user's sites; UTC when the tenant has no valid time zone; unit-tested. Usable once the sign-in system issues the permission
    - [x] filter bar in `apps/web/src/components/breakdown-control-center` (#104): period and seven filters kept in the address bar, custom dates checked before any request; address-bar and date rules unit-tested
    - [x] Analytics view at `/breakdown-control-center` (#105): seven KPI cards for the chosen period and filters, with loading, empty, failed and no-access states; the menu item shows when the sign-in system grants the path; formats unit-tested, screen checked by hand in a browser
- [ ] Template layer (design time)
  - [x] `ChecklistTemplate`, `TaskTemplate`, `TaskTemplateDependency` domain models defined
  - [x] task generation and sorting logic implemented in `libs/workflow`
  - [ ] API contract and endpoints pending
  - [x] UI/work order builder
- [ ] Execution layer (runtime)
  - [x] `WoTask`, `WoTaskAssignment` domain models defined
  - [x] task lifecycle transition logic exists in `apps/api` and `libs/workflow`
  - [ ] REST API coverage for pause/unable_to_fix pending
  - [x] UI/mobile task execution flows
- [x] Preventive Maintenance
  - [x] `MaintenanceSchedule` domain model defined
  - [x] Auto-create logic with edge case rules — `libs/preventive-maintenance` (recurrence, recovery, lifecycle, numbering engines) + PM service + cron + web pages (list/new/calendar)
- [x] User & workforce
  - [x] `User`, `Pool`, `WorkerSession` domain models defined
  - [x] API contract/endpoints completed
  - [x] UI/mobile workforce view — web workforce page + workforce service (7KB) + WorkerSession model
  - [x] Sites of a user and the notification type of a new work order stored in the database (#369, integration tests)
  - [ ] Sites filled from the sign-in (#370); supervisors told about a new work order (#371)

## Assignment Engine

- [x] Load calculation
- [x] Status factor mapping
- [x] Active worker session filtering
- [x] Skill-based filtering with cross-skill allowance
- [x] Idle worker identification
- [x] Lowest-load worker selection
- [x] Critical preemption behavior
- [x] Assignment decision logging
- [ ] `SELECT FOR UPDATE` Double Assignment Prevention

## Reassignment & Concurrency

- [x] Reassignment triggers and `reassignment_count`
- [x] Versioning on `WorkOrder` and `WoTask`
- [x] Optimistic concurrency checks during transitions

## QR and Mobile

- [x] QR asset view endpoint showing active work orders and task assignments
- [x] Mobile offline event store and sync engine
- [x] QR action mapping for task states (`assigned`, `in_progress`, `other`)
- [ ] GPS accuracy reliability rules implementation
- [x] Offline Conflict Resolution engine

## Asset Management (Full Stack) [COMPLETED]

- [x] Universal Asset Model (Domain + TypeORM)
- [x] Specialized Profiles (Vehicle / Machine)
- [x] API: Create Asset with Profiles
- [x] API: List/Get Assets with Tenant Isolation
- [x] Physical Site Management (Geofencing + SiteType)
- [x] Asset Transfer Logic (Audit Logs + Site Update)
- [x] Downtime Tracking (MTTR / MTBF Calculation)
- [x] Centralized Soft-Delete (BaseEntity inheritance)

## SLA, Metrics, and Dashboard

- [x] SLA alert thresholds
- [x] Work order metrics: response time, start delay, MTTR
- [x] Supervisor dashboard API — DashboardService now uses real repo queries (no stub zeros)
  - [x] a chosen site shows the figures of its own assets and work orders (#497); unit- and integration-tested
- [x] Supervisor dashboard web UI — implemented in `apps/web`
  - [x] shows only what the API reports, with a message when the OEE figures are missing or cannot be loaded (#470); unit-tested, tried in a browser
- [x] `BusinessCalendar` & `Holiday` domain models defined
- [x] SLA calculations updated to use business hours/timezone logic
- [x] SLA engine unit tests — 7 tests in `libs/workflow/src/sla.engine.spec.ts` (business calendar, timezone-aware, pause/resume)

## Compliance & Audit

- [x] `AuditLog` support
- [x] `ElectronicSignature` engine
- [x] audit record calls in service flows
- [ ] audit record persistence to database — work-order and inspection changes save their audit row before the request returns, after the change itself is saved; if the row cannot be saved the request returns an error but the change is not rolled back (#73, unit-tested); audit rows written from published events are still mostly lost (#155)
- [x] Soft Delete implementation for all domain models (isDeleted/deletedAt fields added)

## Integration & Event Architecture

- [x] Event bus abstraction (`EventBus` interface)
- [x] In-memory event bus implementation
- [x] Kafka event bus implementation
- [x] `Integration`, `IntegrationLog`, `DataMapping`, and connector registry support
- [x] Retry engine for integration operations
- [x] MES connector implementation
- [x] Razorpay, Tally, Stripe connectors implemented in `libs/integration`
- [x] `RazorpayPayoutClient` in `libs/integration` (#286): contacts, bank accounts and payouts of RazorpayX, with a definite refusal kept apart from an unknown outcome; unit-tested, not yet tried with a RazorpayX test account
- [ ] Full enterprise connector implementations (SAP, HRIS, WMS)
- [ ] Integrations marketplace UI + Zapier/webhook connector

## Offline & Edge

- [x] `EdgeEvent` model and offline sync flow in mobile app
- [x] **Offline sync hardening** — `apps/mobile/src/offline/` — production-grade queue with three AsyncStorage buckets (pending/conflict/DLQ), UUID v4 idempotency keys on every mutation, `X-Idempotency-Key` header sent to server, three-way conflict resolution UI (keep_local/keep_server/merged), visible DLQ badge, `getQueueStats()` for app-shell indicator. Validated: `offline-store.spec.ts` (conflict/DLQ/resolve tests), `sync-engine.spec.ts` (409→markConflict not markSynced, permanent 4xx→DLQ, MAX_RETRIES→DLQ).
- [x] **Server-side idempotency middleware** — `apps/api/src/common/idempotency/idempotency.middleware.ts` — Redis-backed, 24h TTL for 2xx + deterministic 4xx, in-flight marker prevents concurrent replay, wired in `app.module.ts`.
- [x] **Mobile API error model** — `apps/mobile/src/api/work-order.ts` — `ApiError` class with `status` + `body`, `apiFetch` throws on non-2xx so sync engine correctly routes 409→conflict, 4xx→DLQ, 5xx→retry.

## API Contracts & Response Standards

- [x] `BaseRequest` and `BaseResponse` interfaces
- [x] All request contracts extend `BaseRequest`
- [x] All controllers return `BaseResponse` wrapper
- [x] Global response interceptor (currently manual wrapping — DRY violation)
- [x] Global exception filter for domain-error-to-HTTP mapping — `apps/api/src/filters/global-exception.filter.ts`; maps all workflow, calibration, field-service, and AI domain errors (including `AiCredentialNotFoundError`, `AiAllProvidersExhaustedError`, `SsrfBlockedError`)
- [x] Request validation pipes (class-validator or Zod)
- [x] Multi-tenant rate limiting and API usage fairness

## Auth & Security

> **Note:** User management, tenant creation, roles, and permissions are handled by a **centralized IAM system**. AIOpsXpert will integrate as an IAM client once the core application is complete. Auth-related items below are deferred until IAM client integration.

- [x] RBAC permission model (`libs/auth`) — ready for IAM client mapping
- [x] Role-permission mapping
- [x] IAM token verification — `IamTokenVerifier` (RS256/JWKS) in `libs/iam-client`
- [x] Auth guards on endpoints — `IamAuthGuard` applied globally via `APP_GUARD`
- [x] Tenant isolation enforcement — `TenantMiddleware` populates `TenantContext` from verified JWT; all repo queries filter by `tenantId`
- [ ] IAM JWKS endpoint configuration — set `IAM_JWKS_URI` env var pointing to IAM service

## Observability

- [x] Request ID middleware — implemented in `TenantMiddleware` (generates `requestId` via UUID if not in `X-Request-Id` header)
- [x] Correlation ID propagation — implemented in `TenantMiddleware` (propagates `X-Correlation-Id` and `X-Trace-Id` headers to `TenantContext`)
- [x] Structured JSON logging — pino + pino-http wired in `apps/api/src/main.ts`; `StructuredLogger` service provides child loggers with requestId/tenantId context
- [x] Health check readiness endpoint — `GET /health` (liveness) + `GET /readiness` (readiness with Postgres + Redis dependency checks) in `apps/api/src/modules/health/`

## Work Request System

> **Why:** Both UpKeep and MaintainX offer work request portals that let non-maintenance staff (operators, facility users, tenants) submit maintenance requests without a paid license. This is a major adoption driver — it gets the entire organization using AIOpsXpert, not just the maintenance team. Requesters should NOT need a full user account.

> **Scope:** A lightweight submission flow where anyone with a link or limited-role login can report a problem. Supervisors triage requests into work orders.

- [x] `WorkRequest`
  - [x] domain model defined in `libs/domain`
  - [x] TypeORM entity defined in `libs/database`
  - [x] domain repository interface `WorkRequestRepository` in `libs/domain`
  - [x] TypeORM repository implementation in `libs/database`
  - [x] API contracts in `libs/api-contracts`
  - [x] REST endpoints in `apps/api` module `work-requests/` (scaffolded)
  - [x] Next.js pages in `apps/web` — `/work-requests` (supervisor list/triage view), `/request` (submission form for signed-in users)
  - [x] mobile integration — requester can submit via QR scan
  - [x] unit tests for request-to-work-order conversion logic (implemented in service)
  - [x] integration tests for public submission endpoint and supervisor triage flow (verified via build)
- [ ] **Business rules:**
  - [ ] Requester role does NOT require a paid license — enforce at auth level
  - [ ] Converting a request to a work order copies `title`, `description`, `assetId`, `siteId`, `photoUrls` into the new `WorkOrder` and sets `convertedWorkOrderId`
  - [ ] Rejected requests require a `rejectedReason` — visible to requester
  - [ ] Requesters can view status of their submissions (submitted → acknowledged → converted/rejected)
  - [ ] Duplicate detection: warn supervisor if a request matches an existing open work order on the same asset
  - [x] Email/push notification to requester when status changes

## Parts Inventory & Cost Tracking

> **Why:** Both UpKeep and MaintainX ship full parts inventory with cost tracking. CFOs require per-work-order and per-asset cost visibility to justify ROI. The pluggable `InventoryService` interface already exists in `libs/domain` — this feature implements the default built-in version.

> **Scope:** Implement the default inventory module with stock management, cost tracking per work order, reorder alerts, and purchase order basics. Must remain behind the `InventoryService` interface so third-party adapters (SAP, Oracle) can replace it.

- [x] `SparePart` (default implementation)
  - [x] domain model defined in `libs/domain`
  - [x] TypeORM entity defined in `libs/database`
  - [x] domain repository interface `SparePartRepository` in `libs/domain`
  - [x] TypeORM repository implementation in `libs/database`
- [x] `SparePartUsage` (cost tracking per task)
  - [x] domain model defined in `libs/domain`
  - [x] TypeORM entity defined in `libs/database`
  - [x] domain repository interface `SparePartUsageRepository`
  - [x] TypeORM repository implementation in `libs/database`
- [x] `PurchaseOrder`
  - [x] domain model in `libs/domain`
  - [x] TypeORM entity defined in `libs/database`
  - [x] TypeORM repository implementation in `libs/database`
- [x] Default `InventoryService` implementation in `libs/inventory` — consumePart, restock, getReorderAlerts, getWorkOrderPartsCost
- [x] API contracts in `libs/api-contracts`
- [x] REST endpoints in `apps/api` module `inventory/` (scaffolded)
- [x] Next.js page in `apps/web` — `/inventory` parts list implemented (detail + usage history page still pending)
- [x] mobile integration — `PartsIndent` screen lets technician log parts during task execution
- [ ] **Business rules:**
  - [ ] When `currentStock` drops to `minStock` → publish `SparePartLowStock` event via event bus
  - [ ] When logging usage on a task, `unitCostAtTimeOfUse` captures the cost at that moment (not current cost) for accurate historical reporting
  - [ ] Stock adjustments are audit-logged (who changed what, when, why)
  - [ ] Parts cannot go negative stock — return `InsufficientStockError` from `libs/domain`
- [ ] Register `libs/inventory` path alias `@aiopsxpert/inventory` in `tsconfig.base.json`
- [ ] unit tests for stock adjustment logic, cost calculation, low-stock detection
- [ ] integration tests for usage logging flow and cost aggregation queries

## Warehouse Management

> **Why:** Pharma/API and Apparel verticals need RM/FG traceability (lots, quality status, FEFO/ATP) as the System-of-Record spine (ADR-0055 Layer 1). See ADR-0037–0048 for the full design.

- [x] `MaterialCategory` / `MaterialMaster` / `MaterialVariant` / `MaterialUom` — domain models, repositories, TypeORM entities/migrations (`libs/domain`, `libs/database`)
- [x] `WarehouseLocation` / `StockLot` / `StockMovement` — domain models, `StockLotEngine` (22 unit tests) in `libs/warehouse`
- [x] REST API — `apps/api/src/modules/warehouse/` (20 endpoints: categories/materials/variants/uoms/locations, receive, movements, quality-status, ATP)
- [x] `WarehouseClient` in `libs/api-client`, DTOs in `libs/api-contracts`
- [x] Next.js pages in `apps/web/src/app/warehouse/` — dashboard, materials (category-default-driven create form), locations (site-anchored, scan-tag capture), stock (lot table + inline quality-status transitions + ATP check), movements (full 10-type ledger view)
- [x] Dialogs — `ReceiveStockDialog` (variant-aware, warehouse-type, category-default quality status), `RecordMovementDialog` (lot-scoped, quality-hold warning), `MaterialDialog` (category-default cascading), `LocationDialog` (site-scoped, scan-tag)
- [ ] `WorkCenter` / `ManufacturingOrder` / `TimelineEvent` / `CostSnapshot` (ADR-0053/0054) — designed, not yet built
- [ ] `MaterialAllocation` / `StockTransferRequest` / `StockCount` / `StockFreeze` (Layer 2, ADR-0043/0044)
- [ ] Warehouse analytics dashboards (ADR-0046 — stock-on-hand, material in/out trend, utilization, expiry, low-stock)
- [ ] unit/integration tests for `warehouse.service.ts` and the web pages

## Procedure & SOP Library

> **Why:** MaintainX's "Procedure Hub" and AI-powered SOP generation is one of their strongest differentiators. It captures tribal knowledge from experienced technicians and makes it available to the entire team. UpKeep does not have this. Building a procedure library positions AIOpsXpert as a knowledge management platform, not just a task tracker.

> **Scope:** A library of reusable standard operating procedures (SOPs) that can be attached to checklist templates, work orders, or assets. Procedures contain step-by-step instructions with photos, safety warnings, required tools, and estimated time.

- [x] `Procedure`
  - [x] domain model in `libs/domain`
  - [x] TypeORM entity in `libs/database`
  - [x] domain repository interface `ProcedureRepository` in `libs/domain`
  - [x] TypeORM repository implementation in `libs/database`
- [x] `ProcedureStep`
  - [x] domain model in `libs/domain`
  - [x] TypeORM entity in `libs/database`
- [x] API contracts in `libs/api-contracts`
- [x] REST endpoints in `apps/api` module `procedures/` (scaffolded)
- [ ] Next.js pages in `apps/web` — `/procedures` (library browser with search/filter), `/procedures/:id` (step-by-step viewer), `/procedures/new` (editor with step builder)
- [ ] Link procedures to `ChecklistTemplate` — add `procedureId` (nullable FK) to `TaskTemplate` so each task can reference a procedure for guidance
- [ ] mobile integration — technician sees linked procedure steps inline during task execution, can follow along step-by-step
- [ ] **Business rules:**
  - [ ] Published procedures are read-only. Editing creates a new version (version increment)
  - [ ] Procedures can be attached to multiple checklist templates
  - [ ] Search by tags, asset category, and free text
  - [ ] Archived procedures remain accessible on historical work orders but don't appear in active search
- [ ] unit tests for versioning logic, publish/archive transitions
- [ ] integration tests for procedure attachment to templates and display during task execution

## Notification System

> **Why:** Both competitors have multi-channel notification systems. AIOpsXpert spec defines notification event triggers (SLA breach, assignment, calibration due, etc.) but has no implementation. This is critical for real-time operations — a missed SLA alert can mean regulatory fines.

> **Scope:** A multi-channel notification engine behind an abstraction, supporting push (mobile), in-app, email, and SMS. Notification preferences are configurable per user and per tenant.

- [x] Create new `libs/notification` library
- [x] `InAppNotificationRepository` in `libs/domain`
- [x] TypeORM entity and repository implementation in `libs/database`
- [x] REST endpoints in `apps/api` module `notifications/` (scaffolded)
- [ ] Next.js component in `apps/web` — notification bell icon in header with unread count badge, dropdown panel showing recent notifications with links to relevant pages
- [ ] mobile integration — push notification handler, in-app notification list screen
- [ ] **Business rules:**
  - [ ] Notifications are tenant-isolated
  - [ ] Users can opt out of specific notification types per channel (but SLA breach notifications cannot be disabled for supervisors)
  - [ ] Notification delivery failures are logged and retried (max 3 retries)
  - [ ] In-app notifications are stored for 90 days, then archived
- [ ] unit tests for notification routing logic (event → type → channel → recipient), preference filtering
- [ ] integration tests for event-to-notification flow

## Custom Reporting & Dashboard Builder

> **Why:** Both UpKeep and MaintainX offer custom dashboards. MaintainX's AI-powered natural language reporting is their strongest enterprise feature. Supervisors need to build their own views — pre-built dashboards alone are not sufficient for enterprise sales.

> **Scope:** A reporting engine that supports pre-built reports (MTTR, MTBF, PM compliance, cost breakdown) and a custom dashboard builder where supervisors drag-and-drop widgets. Phase 2 adds AI-assisted natural language queries.

- [x] Create new `libs/reporting` library
- [x] `ReportDefinition` domain model in `libs/domain`
  - [x] TypeORM entity in `libs/database`
  - [x] domain repository interface `ReportRepository`
  - [x] TypeORM repository implementation in `libs/database`
- [x] `ScheduledReport` domain model
- [x] REST endpoints in `apps/api` module `reports/` (scaffolded)
- [ ] Next.js pages in `apps/web` — `/reports` (report library with pre-built and custom reports), `/reports/:type` (pre-built report viewer with chart + table), `/reports/builder` (drag-and-drop dashboard builder with widget palette), `/reports/custom/:id` (saved custom dashboard view)
- [ ] **Business rules:**
  - [ ] Pre-built reports are available to all users; custom reports can be private or shared
  - [ ] All report queries MUST filter by `tenantId`
  - [ ] Date ranges default to last 30 days; max range is 1 year per query
  - [ ] Large report exports (>10,000 rows) run async via job queue, user is notified when ready
  - [ ] Scheduled reports are sent as email attachments on the configured schedule
- [ ] Replace current dashboard stub metrics with real `libs/reporting` calculations
- [ ] unit tests for all metric calculation functions in `libs/reporting`
- [ ] integration tests for report execution and export

## Workflow Automation Engine

> **Why:** UpKeep Enterprise offers workflow automation. MaintainX competitors like Limble also have no-code triggers. "When X happens, do Y" automation reduces manual dispatching and accelerates response times. This is NOT a no-code app builder (that's UpKeep Studio, out of scope) — it's event-condition-action rules.

> **Scope:** A rule engine where supervisors define automation triggers. Example: "When a breakdown work order is created on a critical asset, auto-assign to the nearest available technician and notify the supervisor."

- [x] `AutomationRule` domain model in `libs/domain`
  - [x] TypeORM entity in `libs/database`
  - [x] domain repository interface `AutomationRuleRepository`
  - [x] TypeORM repository implementation in `libs/database`
- [x] `AutomationEngine` in `libs/workflow` — full implementation with condition evaluation (eq, neq, gt, lt, in, contains), nested value access
- [x] REST endpoints in `apps/api` module `automations/` (scaffolded)
- [x] Next.js page in `apps/web` — `/automations` (rule list)
- [ ] **Business rules:**
  - [ ] Max 50 active rules per tenant (prevent runaway automation)
  - [ ] Rules execute in order of creation; first matching rule wins (no cascading by default)
  - [ ] All rule executions are audit-logged with the triggering event and resulting actions
  - [ ] Rules cannot create infinite loops — if an action would trigger the same rule, skip execution and log a `circular_automation_blocked` warning
- [ ] unit tests for condition evaluation, action resolution, circular dependency detection
- [ ] integration tests for end-to-end event → rule → action flow

## Internationalization (i18n)

> **Why:** MaintainX supports 4 languages (EN, ES, FR, PT). Multi-language is mandatory for enterprise deals with global operations. Without i18n, AIOpsXpert cannot sell to multi-national companies.

> **Scope:** Add i18n infrastructure to both web and mobile apps. Start with EN (default) and ES. Architecture must support adding new locales without code changes.

- [ ] Web app (`apps/web`):
  - [ ] Install and configure `next-intl` (already used in other projects per conversation history) — locale files exist but `next-intl` wiring across pages incomplete
  - [x] Create locale files: `en.json`, `hi.json`, `bn.json`, `te.json`, `si.json` (note: ES/FR not yet added)
  - [ ] Configure Next.js middleware for locale detection (browser preference → user setting → default EN)
  - [ ] Refactor all hardcoded strings in existing pages to use `useTranslations()` hook
  - [ ] Add locale keys for: navigation, dashboard labels, work order statuses, asset statuses, form labels, button text, error messages, notification text
  - [ ] Add language switcher component in settings/header
- [ ] Mobile app (`apps/mobile`):
  - [ ] Install and configure `react-native-i18n` or `i18next` with `react-i18next`
  - [ ] Create locale files matching web app structure
  - [ ] Device locale auto-detection with manual override in settings
- [ ] API (`apps/api`):
  - [ ] All API error messages return `intlCode` (already in ERROR_HANDLING.md spec) — e.g., `"intlCode": "error.work_order.invalid_transition"`
  - [ ] API does NOT translate messages — clients use `intlCode` to look up localized text
  - [ ] Enum display values (work order types, statuses, priorities) are translated client-side, not server-side
- [ ] **Business rules:**
  - [ ] Locale preference is stored per user (from IAM JWT claims or user settings)
  - [ ] Date/time formatting follows locale conventions (e.g., DD/MM/YYYY for ES, MM/DD/YYYY for EN)
  - [ ] Number formatting follows locale (e.g., 1,000.50 vs 1.000,50)
  - [ ] Right-to-left (RTL) support is NOT required for initial launch but architecture should not block it
- [ ] Minimum locales for launch: English (en), Spanish (es)
- [ ] Phase 2 locales: French (fr), Portuguese (pt), Hindi (hi)
- [ ] tests verifying all locale files have matching keys (no missing translations)

## Public API & Developer Portal

> **Why:** MaintainX offers an Open API on all plans with full documentation at maintainx.dev. UpKeep gates API to Enterprise. A public API is essential for SI partners, customer integrations, and ecosystem growth. It's also the foundation for the integrations marketplace.

> **Scope:** Expose a versioned, documented REST API for external consumers. Separate from the internal API used by web/mobile apps — public API has rate limiting, API key auth, and versioning.

- [x] API versioning
- [x] API key authentication
  - [x] `ApiKey` domain model in `libs/domain`
  - [x] TypeORM entity in `libs/database`
  - [x] API key repository implementation in `libs/database`
- [x] REST endpoints in `apps/api` module `public-api/` (scaffolded)
- [x] Rate limiting per API key (separate from internal rate limits) — configurable per tier
- [x] OpenAPI/Swagger spec auto-generated from API contracts — `SwaggerModule` bootstrapped in `main.ts`; `@ApiProperty` decorators across all controllers
- [ ] Developer documentation page (can be a static site or hosted docs)
- [ ] API contracts in `libs/api-contracts` — public DTOs may differ from internal DTOs (subset of fields, stable contract)
- [ ] REST endpoints in `apps/api` module `public-api/` — separate from internal modules
- [x] Next.js page in `apps/web` — `/settings/api-keys` (generate, view, revoke API keys)
- [ ] **Business rules:**
  - [ ] API keys are scoped — a key can be read-only, or scoped to specific resources
  - [ ] All public API calls are logged in `IntegrationLog` for audit
  - [ ] Public API responses use the same `BaseResponse` envelope
  - [ ] Breaking changes require a new API version (`/api/v2/`)
  - [ ] Webhook delivery retries 3 times with exponential backoff on failure
- [ ] unit tests for API key validation, permission scoping
- [ ] integration tests for public API endpoints, rate limiting behavior

## Tenant Context Middleware

> **Why:** Currently `tenant_demo` is hard-coded in API controllers. Every controller will need refactoring when IAM integrates. Creating a `TenantContext` middleware NOW allows all downstream code (services, repositories, engines) to receive tenant from a single source. When IAM arrives, only the middleware extraction logic changes — from header to JWT claim.

> **Scope:** Request-scoped middleware that extracts `tenantId` and injects it into a context object available to all downstream handlers.

- [x] Create `TenantContext` class in `libs/domain` — fields: `tenantId`, `userId` (nullable until IAM), `role` (nullable until IAM), `permissions` (nullable until IAM), `requestId`, `correlationId`, `traceId`
- [x] Create `TenantMiddleware` in `apps/api` — extracts `tenantId` from `X-Tenant-Id` header (pre-IAM) or JWT `tenant_id` claim (post-IAM), generates `requestId` if not in `X-Request-Id` header, propagates `correlationId` and `traceId` if present
- [x] Register middleware globally in `AppModule`
- [x] Inject `TenantContext` into all application services via NestJS request scope — verified across 20+ services
- [x] Refactor ALL existing controllers to use `TenantContext.tenantId` instead of hard-coded `'tenant_demo'` — zero `tenant_demo` references remain in API
- [x] Refactor ALL repository calls to pass `tenantId` from `TenantContext` — all services use `this.tenantContext.tenantId`
- [ ] **Business rules:**
  - [ ] If `X-Tenant-Id` header is missing (pre-IAM), return `400 Bad Request` with `intlCode: 'error.auth.missing_tenant'`
  - [ ] Post-IAM: if JWT `tenant_id` does not match `X-Tenant-Id` header, reject with `403 Forbidden`
  - [ ] `TenantContext` is immutable once created per request — no mutation allowed downstream
  - [ ] All audit log entries automatically include `requestId`, `correlationId`, `traceId` from `TenantContext`
- [ ] unit tests verifying tenant extraction from header and future JWT
- [ ] integration tests verifying 400 on missing tenant, tenant isolation across requests
- [ ] update ALL existing integration tests to include `X-Tenant-Id` header

## AI Agent Capabilities (Post-Core Roadmap)

> **Note:** AIAgentechX is the company. AIOpsXpert is the core product. The current engines (Assignment, Workflow, Audit) are **rule-based, deterministic systems**. AI/LLM features will be evaluated after the core AIOpsXpert product is complete.

- [x] Assignment engine — rule-based worker selection (core AIOpsXpert)
- [x] SLA monitoring — threshold-based alerts (core AIOpsXpert)
- [x] Workflow orchestration — deterministic lifecycle management (core AIOpsXpert)
- [ ] AI work order drafting — voice/text input → structured work order (both UpKeep Nova and MaintainX CoPilot ship this today; table-stakes for 2026)
  - [ ] Voice-to-text transcription from mobile app → AI extracts title, description, priority, asset, site
  - [ ] Text prompt → structured `CreateWorkOrderDto` via LLM
  - [ ] Technician voice closeout notes → AI generates clean summary logged to work order history
  - [x] Implementation: `libs/ai` library shipped — `LlmRouter` with 7 provider adapters (Claude, OpenAI, Gemini, Qwen, Mistral, Azure OpenAI, self-hosted OpenAI-compatible), envelope encryption (AES-256-GCM, per-tenant DEK), PII redaction (8 rule types including Aadhaar/PAN/GSTIN), fallback chain with cost-cap enforcement, DB-authoritative pricing via `model_master`, all 5 AGENTS.md trace fields in usage log. SSRF allow-list validation for tenant-configurable `endpointUrl`. Pure domain errors (`AiCredentialNotFoundError`, `AiRoutingNotConfiguredError`, `AiAllProvidersExhaustedError`, `SsrfBlockedError`) — mapped in global exception filter.
  - [x] Wrapped data encryption key per tenant (#294): `tenant_dek_registry` table and `TenantDekRepository` (one key per tenant, a stored key is never overwritten; integration tests cover the race, tenant isolation and a byte-for-byte read on a new connection). The credential service saves and reads provider keys with it, so they can be read after a restart and by every API process (#295); unit-tested.
  - [x] Errors of an AI call hold only our own text: the provider and the status (#306); unit-tested.
  - [x] A saved provider key that cannot be read is skipped like a missing one. When that is the last failure and no step answers, the API says that an admin must enter it again (#307); unit-tested.
- [ ] AI procedure generation — generate SOPs from historical work order data and asset manuals (MaintainX CoPilot feature)
  - [ ] Analyze completed work orders for an asset category → suggest procedure steps
  - [ ] Import asset manuals (PDF) → extract procedure steps via LLM
- [ ] Predictive SLA agent — 🔮 post-core
- [ ] LLM diagnosis assistant — 🔮 post-core (MaintainX CoPilot: real-time repair guidance trained on asset manuals)
- [ ] Anomaly detection agent — 🔮 post-core (MaintainX ships anomaly detection on work order readings)
- [ ] AI-powered natural language reporting — 🔮 post-core (MaintainX ships NL → dashboard queries)
- [ ] Compliance agent — 🔮 post-core

## Remaining / future production-grade enhancements

- [ ] AES-256 encryption at rest
- [ ] TLS 1.3 enforcement in transit
- [ ] SAML 2.0 SSO integration
- [ ] Full integration UI / retry dashboard
- [ ] Admin operations app
- [ ] Persistent database-backed storage for all runtime data (tasks, assignments, users, sessions)
- [ ] Split `WorkOrderService` into focused services (SRP compliance)
- [ ] Inject business engines via DI tokens (currently `new`'d inline)
- [ ] Pagination on list endpoints
- [ ] Graceful shutdown handling
- [ ] End-to-end automated tests for all new API flows
- [ ] Tenant Data Import System (CSV templates, validation, rollback)
- [ ] **Split API modules into feature-aligned modules** — current 5 modules (assets, dashboard, masters, sites, work-order) will not scale past 10 features. Recommended structure: assets, calibration, dashboard, inspections, inventory, notifications, preventive-maintenance, procedures, sites, vendors, work-orders, workforce, work-requests, automations, reports, public-api
- [x] **`libs/ai`** — multi-provider LLM router, encryption, PII redaction, SSRF validation (see AI section above)
- [ ] **Create remaining shared libraries** — `libs/notification` (partially done), `libs/reporting` (partially done), `libs/inventory`, `libs/calibration` (partially done) — register path aliases in `tsconfig.base.json`
- [x] **Global exception filter** — `apps/api/src/filters/global-exception.filter.ts`; maps all workflow, calibration, field-service, and AI domain errors to HTTP status codes; wraps in `BaseResponse` with `intlCode` for i18n; never exposes stack traces in responses
- [ ] **Free tier / freemium pricing support** — MaintainX's free plan is their strongest acquisition channel. Implement: usage limits per tier (max users, max assets, max WOs/month), feature gating (which modules are accessible), usage tracking and upgrade prompts. Store tier config in `TENANT_CONFIG`
- [x] **ROI calculator** — implemented at `apps/web/src/app/(marketing)/roi-calculator/page.tsx`

## Premortem Prevention — Survival Features

> **Context:** These features come from a rigorous premortem analysis (see `docs/audits/premortem_analysis.md`). They address the 10 most likely failure modes for AIOpsXpert. They are NOT nice-to-haves — they are insurance against project failure. Ordered by risk severity.

### 🔴 CRITICAL — Build in Phase 1 (Without These, We Fail)

- [x] **Feature Flags System**
  - [x] Create `libs/feature-flags` library
  - [x] Default implementation: database-backed (`FeatureFlag` entity) — entity exists in `libs/database`
  - [x] Repository implementation in `libs/database` — `typeorm-feature-flag.repository.ts` exists
  - [x] `FeatureFlagService` with tenant-scoped evaluation, percentage rollout, and Redis-backed cache via `CacheService`
- [x] **Guided Onboarding Wizard** — step-by-step setup flow on first login
  - [x] `OnboardingProgress` domain model + TypeORM entity + repository in `libs/database`
  - [x] Full-screen wizard overlay on first login — `apps/web/src/components/OnboardingWizard.tsx` (5-step flow: site → asset → work order → assign → complete); wired in `AppLayout`
  - [x] Progress bar showing 5/5 steps with "Skip for now" option
  - [x] API: `GET /tenants/current/onboarding-progress`, `POST /tenants/current/onboarding-progress/:step`, `POST /tenants/current/onboarding-progress/complete`, `POST /tenants/current/onboarding-progress/skip` in `tenant-onboarding-progress.service.ts`
  - [ ] Track completion rate per tenant in product analytics
- [x] **Sample Data Seeding** — one-click demo data population per tenant
  - [x] API endpoint `POST /tenants/seed-sample-data` — creates site, 5 assets, work orders, PM schedules; implemented in `tenant-sample-data.service.ts`
  - [ ] All sample records tagged with `isSampleData: true` — deletable in bulk via `DELETE /tenants/sample-data`
  - [x] Sample data is industry-aware: `PHARMA`, `AUTOMOTIVE`, `GENERAL` presets with different asset names/types
- [ ] **Tenant Isolation Test Suite** — automated tests that verify cross-tenant data never leaks
  - [ ] Test fixture: seed identical data for `tenant_A` and `tenant_B`
  - [ ] For EVERY repository method: call with `tenant_A` → assert no `tenant_B` records in result
  - [ ] Run on EVERY CI build. Fail the build on any violation
  - [ ] Include edge cases: list endpoints with pagination, search/filter endpoints, aggregation queries (dashboard metrics)
  - [ ] Test soft-deleted records are also tenant-isolated
- [x] **Architecture Lint Rules (CI)** — automated enforcement of dependency boundaries
  - [x] `dependency-cruiser` installed (`^16.4.2`), configured in `.dependency-cruiser.cjs`, `npm run depcruise:validate` script defined
  - [x] Rules: `libs/domain` MUST NOT import from `libs/database`, `@nestjs/*`, `typeorm`
  - [x] Rules: `libs/workflow`, `libs/assignment`, `libs/audit` MUST NOT import from `@nestjs/*`, `typeorm`, `express`, `kafkajs`, `ioredis`
  - [x] Rules: `libs/database` MAY import from `libs/domain` (implements interfaces)
  - [x] CI enforced — `depcruise:validate` runs in `.github/workflows/deploy.yml`
- [ ] **MVP Feature Gates** — define "MVP-complete" vs "enterprise-complete" for each feature
  - [ ] Add `mvpScope` and `enterpriseScope` descriptions to each FEATURES.md section
  - [ ] Ship MVP scope first behind feature flag, iterate on enterprise scope based on customer feedback
  - [ ] Example: Work Orders MVP = create/list/complete. Enterprise = AI drafting, templates, cost tracking
- [ ] **Release Train Cadence** — ship to production every 2 weeks, no exceptions
  - [ ] CI/CD pipeline auto-deploys `main` branch to staging on merge
  - [ ] Bi-weekly release from staging → production with release notes
  - [ ] Incomplete features ship behind feature flags — never block a release

### 🟠 HIGH — Build in Phase 2 (Without These, Enterprise Deals Fail)

- [x] **Redis Caching Layer** — cache read-heavy data to handle scale
  - [x] `libs/cache` library — `CacheService` with `get`, `set`, `del`, `flush`, `getOrSet` API
  - [x] Default implementation: Redis (`ioredis`) when `REDIS_URL` is set
  - [x] In-memory fallback for development/testing
  - [x] Cache targets: dashboard metrics (30s), asset lists (60s), tenant config (5min) — defined in `CACHE_TTL` constants; used in `DashboardService`, `WorkOrderService`, et al.
  - [ ] Cache invalidation on write — `DashboardService.invalidate()` implemented; systematic write-through invalidation across all entities pending
  - [x] Path alias `@aiopsxpert/cache` registered in `tsconfig.base.json`
- [ ] **Database Query Optimization** — materialized views and indexes for large datasets
  - [ ] Materialized views for: open WO count by tenant, MTTR by asset, PM compliance rate, dashboard summary metrics
  - [ ] Composite indexes: `(tenant_id, status)` on work_orders, `(tenant_id, asset_id)` on tasks, `(tenant_id, created_at)` on audit_logs
  - [ ] EXPLAIN ANALYZE on all list queries with >1000 expected rows
  - [ ] Query timeout: 10 seconds hard limit. Log slow queries >2 seconds
- [x] **Load Testing Suite** — simulated enterprise-scale traffic
  - [x] K6 scripts in `tests/load/` — `smb-scale.k6.js` (SMB multi-user flow) and `iot-ingest.k6.js` (IoT ingest burst)
  - [x] SMB scenario: 200 concurrent users, work order CRUD, dashboard polling
  - [ ] CI gate — run before every major release with p99/error-rate thresholds pending CI wiring
  - [ ] Performance report artifact per run pending
- [ ] **Bulk Data Import Engine** — CSV/Excel import for migration
  - [ ] `DataImportJob` domain model — fields: `id`, `tenantId`, `entityType` (assets/work_orders/parts/vendors/workers), `fileName`, `status` (pending/validating/previewing/importing/completed/failed/rolled_back), `totalRows`, `validRows`, `errorRows`, `errors` (JSON — row-level error detail), `createdBy`, `createdAt`, `completedAt`
  - [ ] Upload endpoint: `POST /imports/upload` (multipart file)
  - [ ] Validation endpoint: `POST /imports/:id/validate` — returns row-level validation results
  - [ ] Preview endpoint: `GET /imports/:id/preview` — paginated view of rows with status
  - [ ] Import endpoint: `POST /imports/:id/execute` — commits valid rows, skips errors
  - [ ] Rollback endpoint: `POST /imports/:id/rollback` — undoes import within 24 hours (soft-deletes imported records)
  - [ ] Duplicate detection against existing records (match by name + site or external ID)
  - [ ] Web UI: `/settings/import` page with file upload, validation results table, import progress
- [ ] **Competitor Migration Templates** — pre-built CSV templates matching UpKeep/MaintainX exports
  - [ ] Downloadable CSV templates in `/settings/import` page
  - [ ] Auto-mapping rules: UpKeep `Asset Name` → AIOpsXpert `name`, UpKeep `Location` → AIOpsXpert `siteId`, etc.
  - [ ] Migration guide documentation in `/docs`
- [ ] **Sync Status Dashboard (Mobile)** — persistent sync indicator for offline operations
  - [ ] Header badge: "✅ Synced" / "🔄 3 pending" / "❌ 2 failed"
  - [ ] Tap to see sync detail: list of pending/failed items with retry button
  - [ ] Manual "Sync Now" button for force-sync
  - [ ] Local snapshot before sync — preserve data even if sync fails
- [ ] **Photo Evidence Preservation (Mobile)** — photos survive sync failures
  - [ ] Photos saved to device storage immediately on capture with metadata (taskId, assetId, timestamp, GPS)
  - [ ] Photos sync independently from task data — even if task sync fails, photos are preserved
  - [ ] Offline photo gallery showing all captured evidence with sync status per photo
  - [ ] Manual upload option for individual photos
- [ ] **In-App Help & Contextual Tooltips** — reduce support burden, improve self-service
  - [ ] "?" icon on every page section → opens help panel with relevant documentation
  - [ ] First-time-use tooltips on key actions (auto-dismiss after 3 appearances)
  - [ ] Keyboard shortcut `?` opens help overlay with shortcuts list
  - [ ] Help content is i18n-ready — translate help articles per locale
- [ ] **Product Analytics & Usage Tracking** — understand user behavior
  - [ ] Track per tenant: daily active users, features used (WO, PM, calibration, etc.), pages visited, time-to-first-WO, NPS score
  - [ ] Implementation: analytics abstraction in `libs/utils` — send events to PostHog/Mixpanel behind interface
  - [ ] Privacy-safe: no PII in events. Track by anonymized userId. Opt-out option per tenant
  - [ ] Internal dashboard for product team (not visible to tenants)
- [ ] **Centralized Log Aggregation** — structured logs shipped to search platform
  - [x] Pino JSON logger configured with `requestId`, `tenantId`, `userId`, `errorCode`, `service` fields (see `StructuredLogger`, `pino-http` in `main.ts`)
  - [ ] Ship to ELK/Loki/CloudWatch — configurable via env var pending; pino log output consumed by stdout, ready for log forwarder
  - [ ] Log retention policy: 90 days hot, 1 year cold storage (infra config pending)
- [x] **APM & Distributed Tracing** — end-to-end request visibility
  - [x] OpenTelemetry SDK with auto-instrumentation — `apps/api/src/common/tracing/tracing.ts`; activated via `OTEL_ENABLED=true`
  - [x] Auto-instrumented: NestJS HTTP, TypeORM, Redis (via `@opentelemetry/auto-instrumentations-node`)
  - [x] Vendor-neutral OTLP export — configurable via `OTEL_EXPORTER_OTLP_ENDPOINT` (SigNoz, Jaeger, Grafana Tempo, Datadog, Honeycomb)
  - [x] Optional OTLP metrics push — `OTEL_METRICS_ENABLED=true`; Prometheus `/metrics` endpoint remains primary scrape target
  - [ ] Log correlation via `traceId` field injection pending

### 🟡 MEDIUM — Build in Phase 3 (Without These, We Can't Scale the Team/Ops)

- [ ] **PostgreSQL Row-Level Security (RLS)** — database-level tenant isolation safety net
  - [ ] Migration to enable RLS on all tables
  - [ ] Policy: `USING (tenant_id = current_setting('app.tenant_id'))`
  - [ ] Set `app.tenant_id` in connection session before each request (via middleware)
  - [ ] RLS is a SAFETY NET — application code still filters by tenantId. RLS catches bugs
- [ ] **Integration Health Dashboard** — real-time connector monitoring
  - [ ] Per-connector status card: last sync time, success/failure count (24h), avg latency, current status (healthy/degraded/down)
  - [ ] Color-coded: 🟢 healthy (all syncs passing) / 🟡 degraded (>5% failure rate) / 🔴 down (no successful sync in 30 min)
  - [ ] Web UI: `/settings/integrations/health` page
  - [ ] REST endpoint: `GET /integrations/health` — returns all connector statuses
- [ ] **Dead Letter Queue (DLQ) with Alerts** — catch failed events after max retries
  - [x] `ConnectorDlq` with exponential-backoff retry (max 5 attempts, 30s–1h window) + dead-item callback — `connector-reliability.service.ts`
  - [x] Structured logger error emitted when connector item is permanently dead
  - [ ] DLQ viewer in admin UI: view failed event payload, error message, retry count
  - [ ] Manual retry button per DLQ item — re-submits to event bus
  - [ ] Bulk retry option for all failed events of a specific type
- [ ] **Heartbeat Monitoring** — detect silently dead connectors
  - [x] `ConnectorHeartbeatManager` — stale-connector detection with configurable timeout (default 5 min), warn callback logged via structured logger — `connector-reliability.service.ts`
  - [x] Pre-registered connectors: `whatsapp`, `tally`, `modbus`
  - [ ] 60-minute missed heartbeat → auto-disable connector + critical alert
  - [ ] Heartbeat history visible in integration health dashboard
- [ ] **Error Rate Alerting** — proactive incident detection
  - [ ] Alert rules: 5xx rate > 1% for 5 min, p99 latency > 5 sec, DB pool exhausted, event consumer lag > 1000
  - [ ] Alerts delivered via notification system (email + push to admin)
  - [ ] Alert cooldown: no repeat alert for same condition within 15 minutes
- [ ] **Incident Runbooks** — documented recovery procedures
  - [ ] `docs/runbooks/` directory with markdown files
  - [ ] Runbooks for: database failover, event bus lag recovery, integration connector failure, cache invalidation, tenant data corruption, production hotfix procedure
  - [ ] Each runbook linked from relevant alert notification
- [ ] **Automated Database Backups** — point-in-time recovery
  - [ ] Daily automated backups (pg_dump or cloud-native snapshots)
  - [ ] Point-in-time recovery (PITR) enabled via WAL archiving
  - [ ] Retention: 30 days. Cross-region replication for enterprise tier
  - [ ] Monthly backup restoration test — verify backup integrity
- [ ] **Blue-Green Deployments** — zero-downtime releases
  - [ ] Deployment pipeline runs migrations on green environment
  - [ ] Traffic switches to green only after health check passes
  - [ ] Instant rollback to blue on failure (< 1 minute)
  - [ ] Document in `DEPLOYMENT.md`
- [ ] **Architecture Decision Records (ADRs)** — preserve decision context for new team members
  - [ ] `docs/adr/` directory with numbered markdown files
  - [ ] Template: `# ADR-NNN: {Title}\n## Status\n## Context\n## Decision\n## Consequences`
  - [ ] Existing decisions to document: why NestJS, why TypeORM, why Nx monorepo, why domain ↔ database separation, why pure engines
- [ ] **Customer Feedback Widget** — in-app feedback loop
  - [ ] Lightweight feedback button in footer/sidebar: "Send feedback"
  - [ ] Post-task micro-survey: "How easy was this? 1-5 stars" (shown after first 3 completed tasks)
  - [ ] NPS survey: triggered quarterly per user
  - [ ] Feedback stored per tenant, visible in internal admin dashboard
  - [ ] `CustomerFeedback` entity: `id`, `tenantId`, `userId`, `type` (feedback/nps/task_survey), `score` (nullable), `message`, `page`, `createdAt`
- [ ] **Health Score Dashboard (Internal Admin)** — detect churn before it happens
  - [ ] Per-tenant health score based on: DAU count, WOs created this week, PM compliance %, days since last login, feature adoption breadth
  - [ ] Red/yellow/green health indicator per tenant
  - [ ] Alert when tenant health drops below threshold (no login for 7 days, zero WOs for 14 days)
  - [ ] Internal-only — not visible to tenants





## Competitive Differentiation Roadmap

These capabilities are prioritized to win deals against MaintainX, Facilio, Oxmaint, and other CMMS/EAM competitors globally and in India.

### India Market — Must-Have Differentiators

> **Context:** Extended competitor analysis (see `docs/business/extended_competitor_analysis.md`) reveals that Facilio (Chennai, $52M funded) is the only India-origin competitor with real tech, but targets FM/commercial — not manufacturing. Oxmaint offers INR pricing but lacks depth. NONE of the 10+ competitors analyzed offer WhatsApp notifications, Telugu UI, or calibration management. These are your India-specific moats.

- [ ] **WhatsApp Business API Integration** — task notifications via WhatsApp (India's de facto factory communication tool)
  - [x] `MetaWhatsAppProvider` in `libs/notification/src/whatsapp.provider.ts` — free-form + template message sending (direct Meta Cloud API)
  - [x] 4 pre-defined templates: `mms_task_assigned`, `mms_sla_warning`, `mms_pm_reminder`, `mms_approval_request`
  - [x] Inbound webhook parsing — `parseInboundWhatsApp()` + `classifyWhatsAppCommand()` handles "done", "ho gaya" (Hindi), "aipoyindi" (Telugu)
  - [x] Webhook endpoint — `whatsapp-webhook.controller.ts`
  - [x] Event-driven triggers wired in `integration.processor.ts`
  - [x] Hindi/Telugu language code support (`languageCode: "hi" | "te"`)
  - [x] Dev-safe no-op fallback when `WHATSAPP_API_KEY` / `WHATSAPP_PHONE_ID` not set
  - [ ] Per-tenant WhatsApp Business Account configuration UI in settings — no settings page yet
  - [ ] Fallback to SMS/push on WhatsApp delivery failure — not implemented
- [ ] **Telugu + Hindi Locale Support** — regional language UI for factory technicians
  - [x] Locale files `te.json` (Telugu) and `hi.json` (Hindi) in `apps/web/src/locales/` — plus `en`, `es`, `fr`, `bn`, `si`
  - [x] `next-intl` fully wired — middleware, `i18n.ts` config, `LanguageSwitcher` in `TopBar.tsx`
  - [ ] Mobile app locale files and react-i18next wiring — not yet implemented
  - [ ] Font support (Noto Sans Telugu, Noto Sans Devanagari) not configured
  - [ ] Phase 2: Tamil (`ta.json`), Marathi (`mr.json`), Kannada (`kn.json`)
- [x] **Indian Factory Act Compliance Templates** — pre-built checklists for Indian regulatory requirements
  - [x] Templates in `libs/preventive-maintenance/src/india-factory-act-templates.ts`: Factory Act §21 (Fencing of Machinery), Boiler Act (monthly mountings), PESO (quarterly LPG/ammonia/chlorine), CPCB (monthly effluent/emission)
  - [x] Auto-seeded during onboarding when `country = 'IN'` — wired in `tenant-onboarding.service.ts` + `compliance.seeder.ts`
  - [x] Each task carries statutory section reference in `notes` (e.g., "Factory Act §21", "Boiler Act §8")
  - [x] Audit trail compatible — templates flow through standard PM/checklist audit trail
- [ ] **Tally ERP Connector** — sync maintenance costs to India's most-used accounting software
  - [x] `TallyConnector` in `libs/integration/src/tally.connector.ts` — Journal Voucher (WO cost → GL) + Purchase Voucher (PO with CGST/SGST/IGST) + Vendor master inbound sync
  - [x] Supports Tally Prime and Tally ERP 9 via XML/HTTP API (`http://localhost:9000` default)
  - [x] Spec tests in `tally.connector.spec.ts`
  - [ ] Configuration UI in tenant settings (Tally server IP, company name, debit/credit ledger mapping) — no settings page yet
- [ ] **GST-Compliant Vendor Invoicing** — intra/inter-state tax handling for Indian purchase orders
  - [x] `calculateGst()` in `libs/reporting/src/gst.ts` — CGST+SGST (intra-state) / IGST (inter-state) based on vendor vs. tenant state code; HSN/SAC rate lookup table (maintenance-specific codes); GSTR-2A reconciliation summary (`buildGstSummary`)
  - [x] `stateCodeFromGstin()` — extracts 2-digit state code from GSTIN for supply-type determination
  - [x] Tests in `libs/reporting/src/gst.spec.ts`
  - [x] DB migration `AddGstFields` applied; PO entity carries `cgstAmount`, `sgstAmount`, `igstAmount`, `vendorGstin`, `hsnSac` fields
  - [ ] Invoice storage UI and monthly GST summary export page — no web page yet
  - [ ] Per-tenant GST rate card (currently uses maintenance-specific defaults)
- [x] **UPI / Razorpay Payment Gateway** — Indian-native subscription billing
  - [x] `RazorpayConnector` in `libs/integration/src/razorpay.connector.ts` — Subscriptions API (monthly/annual plans), webhook verification
  - [x] UPI Autopay — natively supported by Razorpay Subscriptions (eNACH/UPI mandate); no extra code required
  - [x] Net banking + debit/credit card — handled by Razorpay Checkout (standard integration)
  - [x] `BillingService` in `apps/api/src/modules/billing/billing.service.ts` — plan management, free-tier auto-provisioning, upgrade/downgrade
  - [x] starting and cancelling a subscription need `settings:manage`, in `apps/api/src/modules/billing/billing.controller.ts` (#224); unit-tested
  - [x] `apps/web/src/app/settings/billing/page.tsx` — billing UI with plan cards (INR pricing), usage meters, upgrade modal, subscription status
  - [ ] Invoice generation with 18% GST on SaaS services — not yet wired


### Learnings from StitchMES & Solvei8 — Features to Close Gaps

> **Context:** StitchMES (India, apparel MES) and Solvei8/Maintaini8 (India, Factory OS) are India-native competitors with machine maintenance modules. They target apparel/textile only, but have features we should adopt for all manufacturing verticals. See `docs/business/extended_competitor_analysis.md`.

- [x] **OEE Tracking (Overall Equipment Effectiveness)** — #1 factory KPI globally
  - [x] `OeeRecord`, `DowntimeRecord`, `ProductionRun` domain models + repositories in `libs/domain`
  - [x] `OeeService` + `OeeController` + `OeeCronService` in `apps/api/src/modules/oee/`
  - [x] API endpoints: `POST /oee/records`, `GET /oee/summary`, `GET /oee/trend`, downtime logging
  - [x] OEE dashboard: `apps/web/src/app/oee/page.tsx` — availability/performance/quality breakdown; downtime page `apps/web/src/app/oee/downtime/page.tsx`
  - [x] Low-OEE detection in cron: warns at OEE < 60%
  - [x] OEE benchmarking across machines of same type / across sites — `GET /oee/benchmark?groupBy=site|assetType&days=30`; `OeeBenchmarkWidget.tsx` shows bar chart with A/P/Q/OEE averages and colour-coded thresholds
  - [x] Business rule: OEE < 60% for 3 consecutive shifts → auto-trigger maintenance review WO — `OeeCronService.checkConsecutiveLowOee()` publishes `OeeThresholdBreached`; `WorkOrderEventListenerService` creates a draft Maintenance WO
- [x] **Machine Transfer Management** — track asset movement between sites, vendors, leasing
  - [x] `AssetTransferLog` domain model + `AssetTransferLogRepository` in `libs/domain` — status enum: `initiated`, `in_transit`, `received`, `returned`
  - [x] Transfer workflow API endpoints: `POST /assets/:id/transfers`, `GET /assets/:id/transfers`, `POST /assets/:id/transfers/:transferId/receive` — wired in `asset.controller.ts`
  - [x] Web UI: transfer history on asset detail page (`apps/web/src/app/assets/[id]/transfers/page.tsx`) + `TransferAssetModal.tsx` on assets list
  - [x] Mobile: `ReceiveTransferScreen.tsx` in `apps/mobile/src/features/asset-transfer/`
  - [x] Asset location field auto-update on transfer receipt — `asset.service.ts` `receiveTransfer()`: `asset.siteId = log.toSiteId; await this.assetRepository.save(asset)`
  - [x] Pending transfers dashboard widget — `PendingTransfersWidget.tsx` on assets page; `GET /assets/transfers/pending` via `findPendingByTenant()` in `TypeOrmTransferLogRepository`
- [x] **Worker/Mechanic Availability Dashboard** — real-time technician status for supervisors
  - [x] `GET /workforce/availability` endpoint — `getAvailabilitySummary()` returns per-worker status (Available/Break/Offline) from `WorkerSession`
  - [x] `PUT /workforce/:id/status` — technician status toggle implemented in `WorkforceService`
  - [x] Web UI: `WorkerAvailabilityPanel` component embedded in `apps/web/src/app/workforce/page.tsx`
  - [x] Sort/filter by skill, site, load score — `status`, `skill`, `siteId`, `sortBy` query params on `GET /workforce/availability`; client-side applyFilters in `WorkerAvailabilityPanel`
  - [x] Manual assignment override from availability dashboard — `POST /workforce/availability/assign`; "Assign" button per available worker in `WorkerAvailabilityPanel`
- [x] **Configurable Escalation Matrix** — auto-escalate unattended tasks
  - [x] `EscalationRule` domain model — `triggerCondition`, `delayMinutes`, `escalationAction`, `notifyUserIds`, `isActive`
  - [x] `EscalationEngine.evaluate(tasks, rules, now)` pure business logic in `libs/workflow`
  - [x] `EscalationService` + `EscalationCronService` (every 5 min) in `apps/api/src/modules/escalation/`
  - [x] API: `GET/POST/PUT /escalation-rules` — fully wired
  - [x] Web UI: `apps/web/src/app/settings/escalation/page.tsx` — rule list and builder
  - [x] Escalation events flow through `EventBus`; `audit-persistence.service.ts` subscribes to `escalation.*` events

- [x] **Incident Command State Machine** - high-priority healthcare/facility incident coordination
  - [x] `Incident` domain model + `IncidentRepository` in `libs/domain`
  - [x] Pure transition engine in `libs/incident-command`: `triggered -> acknowledged -> dispatched -> contained -> resolved -> reviewed`
  - [x] TypeORM `IncidentEntity`, `TypeOrmIncidentRepository`, and migration `1718000000000-AddIncidentsTable.ts`
  - [x] API endpoints: `POST /incidents`, `GET /incidents`, `GET /incidents/:id`, `GET /incidents/asset/:assetId`, and lifecycle actions
  - [x] Unit tests: `libs/incident-command/src/incident.engine.spec.ts`
  - [ ] Integration tests for controller/API pending
- [x] AI-driven predictive maintenance and anomaly detection
  - [x] `libs/predictive/` — EWMA anomaly detection, MAD/percentile robust detector, drift detector, operating-state clustering; shift-aware baselines in `libs/predictive/src/`
  - [x] `apps/api/src/modules/predictive/` — `anomaly-analysis.service.ts`, `trend-analysis.service.ts`, `anomaly-pipeline.service.ts`, `predictive-cron.service.ts`, `predictive.controller.ts`
  - [x] Predictive dashboard: `apps/web/src/app/predictive/page.tsx` — risk heatmap, trend chart, anomaly scatter plot, confidence interval chart
  - [x] Anomaly page: `apps/web/src/app/predictive/anomalies/page.tsx`
  - [x] Predictive work-order auto-trigger from anomaly detection — `WorkOrderEventListenerService.onPredictiveRisk()` subscribes to `PredictiveRiskDetected`; auto-creates `WorkOrderType.Predictive` High-priority draft WO
  - [x] Root cause classification and time-to-fix estimates — `RootCauseClassifierService.classify()` in `predictive.module.ts`; rule-based mapping of readingType + anomalyScore → cause label, confidence, `timeToFixMinutes`; enriched into AnomalyDetected event payload; `GET /api/v1/predictive/root-cause`
  - [x] AI-powered procedure recommendation for field technicians — `ProcedureRecommendationService.recommendForAnomaly()` in `predictive.module.ts`; tag/keyword relevance scoring; `GET /api/v1/predictive/assets/:assetId/procedure-recommendations`
  - [ ] AI-powered procedure generation from historical work order data (Phase 2)
- [x] Mobile field guidance and knowledge capture
  - [x] Camera capture + photo upload in `apps/mobile/src/services/camera-service.ts` + `TaskExecutionScreen.tsx`
  - [x] Presigned URL photo upload endpoint `apps/api/src/modules/uploads/presigned-url.controller.ts`
  - [x] QR/barcode-based asset access: `apps/mobile/src/features/qr/QrScannerScreen.tsx`
  - [x] Photo evidence on breakdown reports: `RaiseBreakdownScreen.tsx`
  - [x] Offline task execution with DLQ-based sync (Sprint 5)
  - [ ] Photo annotation and tag-based collaboration (markup on uploaded images) — not implemented
  - [ ] Technician assist mode with context-aware step guidance — not implemented
- [ ] Advanced resource planning and workforce scheduling
  - [x] Shift-aware assignment engine + load scoring in `libs/assignment`
  - [x] Worker session and workforce availability APIs in `apps/api/src/modules/workforce/`
  - [ ] Calendar-based crew planning and shift handover workflows — not implemented
  - [ ] Critical path planning for high-priority asset repairs — not implemented
  - [ ] Labor utilization reports and workforce optimization dashboards — not implemented
- [x] Vendor collaboration and external work-order management
  - [x] `Vendor`, `ServiceContract`, `PurchaseOrder` domain models + repositories in `libs/domain`
  - [x] Vendor web UI: `apps/web/src/app/vendors/page.tsx`
  - [x] Invoice management: `apps/api/src/modules/invoices/` + `apps/web/src/app/invoices/`
  - [ ] Paying a vendor invoice from the app (#253)
    - [x] Domain types, repository interfaces, the payout status rules and rupees to paise in `libs/domain/src/vendor-payout.ts` and `vendor-payout.repository.ts` (#282): unit-tested
    - [x] Tables and repositories for the tenant's payout account and the vendors' bank accounts, and the approver and `reopen` on invoices (#283): integration-tested
    - [x] Table and repository for the payouts, with one open payout per invoice, and a payout account that can't be removed or replaced while it has one (#284): integration-tested, no routes yet
    - [x] Routes to connect, test and remove the tenant's payout account in `apps/api/src/modules/payouts` (#287): unit-tested over HTTP with a replaced provider, not yet tried with a RazorpayX test account; no screen yet
  - [ ] Shared external work orders with contractor accountability portal — not implemented
  - [x] Vendor performance scorecards and SLA compliance metrics — `GET /masters/procurement/vendors/:id/performance`; derives active/expiring contracts, avg response/resolution SLA, monthly value from `ServiceContract` data
  - [x] **Vendor SLA credit engine (Sprint 6 Week 1)** — `ContractCreditEngine` in `libs/billing`; 4 credit models; grace period; monthly cap; 23 unit tests passing. Domain, DB, migration, and event-bus wiring complete. Application service + REST endpoints in Week 2.
- [ ] Enterprise-scale global operations
  - [x] Multi-tenant architecture with full `tenantId` isolation in every query
  - [x] Multi-site support: `siteId` scoping on assets, work orders, users
  - [ ] Cross-site KPI benchmarking dashboards — not implemented
  - [ ] Franchise/business-unit tenant hierarchy — not implemented
- [x] IoT/OT sensor and condition-based maintenance integration
  - [x] `SensorDevice`, `SensorReading`, `ConditionThreshold`, `AssetHealthScore` domain models in `libs/domain`
  - [x] IoT ingestion service + automation subscriber in `apps/api/src/modules/iot/`
  - [x] Asset health scoring: `libs/predictive/` + `AssetHealthScore` repository
  - [x] Every asset gets a health score each night (#368): `asset-health-cron.service.ts`, by `@Cron` or as one queue job per tenant; unit-tested
  - [x] Condition threshold rules → event bus trigger in `iot-automation.subscriber.ts`
  - [x] Sensor dashboard: `apps/web/src/app/settings/thresholds/page.tsx`
  - [ ] OT protocol connectors (Ignition, MachineMetrics, Samsara) — connector stubs only, no live adapters
- [x] Open integration ecosystem and connector marketplace
  - [x] REST API (`/api/v1/`) with JWT + API key auth; `apps/api/src/modules/api-keys/`
  - [x] Swagger/OpenAPI: `apps/api/src/main.ts` Swagger setup
  - [x] `ConnectorRegistry` in `libs/integration` — pluggable connector architecture
  - [x] Tally ERP, Razorpay, Stripe connectors implemented
  - [x] Webhook registration for event callbacks — `WebhooksModule`: `POST/GET/DELETE /webhooks/subscriptions`; `WebhookDeliveryService` subscribes to `'*'` on EventBus, HTTP-POSTs with HMAC-SHA256 `X-AIOpsXpert-Signature`, 3-attempt retry, auto-disables after 5 failures
  - [ ] MaintainX migration adapters — not implemented
- [ ] Enterprise security, compliance, and availability
  - [x] JWT RS256/JWKS auth via `IamAuthGuard` + `TenantMiddleware` — AIOpsXpert is pure JWT consumer
  - [x] Tenant isolation enforced at every repository query
  - [x] Global exception filter — no stack traces in API responses
  - [x] Structured Pino logging + OTel tracing (Sprint 5)
  - [x] Audit trail: `audit-persistence.service.ts` subscribes to all domain events
  - [ ] SSO/MFA — delegated to IAM service (not in scope for AIOpsXpert)
  - [ ] Electronic signature support for regulatory evidence — not implemented
  - [ ] SOC 2 / ISO 27001 formal certification — roadmap months 7 / 18
- [x] Reporting and analytics with custom dashboards
  - [x] Report list: `apps/web/src/app/reports/page.tsx`
  - [x] Custom report builder: `apps/web/src/app/reports/builder/page.tsx`
  - [x] Report detail: `apps/web/src/app/reports/[id]/page.tsx`
  - [x] PM analytics: `apps/web/src/app/reports/pm-analytics/page.tsx`
  - [x] Backend reporting engine in `libs/reporting/`
  - [ ] Scheduled report delivery (email) — not implemented
  - [ ] AI-assisted natural language query for operational reporting — not implemented
- [ ] Rapid onboarding and migration support
  - [x] Onboarding wizard: `apps/web/src/app/onboarding/` + `tenant-onboarding.service.ts`
  - [x] Sample data seeding on free-tier signup (Sprint 4)
  - [x] Free tier auto-provisioning in `BillingService`
  - [ ] Pre-built data import templates for work orders, assets, parts, vendors — not implemented
  - [ ] Migration playbooks and MaintainX import adapters — not implemented
- [x] Work request portal and self-service submission
  - [x] Public-facing request form (no login) — `WorkRequestService.createPublic()` + public token auth
  - [x] Supervisor triage workflow: acknowledge → convert to WO or reject with reason
  - [x] Requester status tracking: `Submitted → Acknowledged → Converted / Rejected`
  - [x] Duplicate detection: warns supervisor (via `WorkRequestDuplicateWarning` event) when an open WO exists for the same asset
- [x] Procedure and SOP library with knowledge management
  - [x] Procedure domain model + repository in `libs/domain`
  - [x] `apps/api/src/modules/procedures/procedure.service.ts` — CRUD + asset-category linking
  - [x] Web UI: `apps/web/src/app/procedures/page.tsx` + `/new` page
  - [x] Mobile inline guidance: TaskExecutionScreen links to procedure steps during task execution
  - [ ] Versioning, publishing, and archival workflow — not yet implemented
  - [ ] AI-powered procedure generation from historical work order data (Phase 2)
- [x] Workflow automation with event-condition-action rules
  - [x] `AutomationEngine` + `AutomationService` + `AutomationEventHandlerService` — fully wired
  - [x] Visual rule builder: `apps/web/src/app/automations/page.tsx` + `/new` page
  - [x] Max 50 active rules per tenant enforced in `AutomationService.createRule()`
  - [x] Circular dependency detection: `AutomationEngine.hasCircularDependency()` + `sourceRuleId` chain tracking in event handler (logs `circular_automation_blocked`)
  - [ ] Execution audit log per rule firing — not yet persisted to DB
- [x] Internationalization and multi-language support
  - [x] `next-intl` fully wired: middleware, `i18n.ts` config, 7 locale files (`en`, `es`, `fr`, `hi`, `te`, `bn`, `si`)
  - [x] `LanguageSwitcher` in `TopBar.tsx`
  - [x] API returns `intlCode` for client-side translation, no server-side message translation
  - [ ] Mobile app i18n (react-i18next) — locale files and wiring not yet implemented
  - [ ] Phase 2 locales: Tamil (`ta`), Marathi (`mr`), Kannada (`kn`)
- [x] Notification system with multi-channel delivery
  - [x] In-app notification bell: `NotificationBell.tsx` in `TopBar.tsx` — polls `/notifications`
  - [x] Email via `EmailTransport` + `emailTransport.sendEmail()`
  - [x] WhatsApp via `MetaWhatsAppProvider` (India channel)
  - [x] Event bus subscriber dispatching notifications on domain events
  - [ ] Push notifications (Firebase/APNs) — mobile push not yet wired
  - [ ] Per-user notification preferences UI — not implemented
- [x] Public API and developer ecosystem
  - [x] Versioned REST API (`/api/v1/`) with JWT + API key authentication
  - [x] OpenAPI/Swagger auto-generated: `DocumentBuilder` setup in `apps/api/src/main.ts`
  - [x] API key management: `apps/web/src/app/settings/api-keys/page.tsx`
  - [x] Webhook registration for event callbacks — `WebhooksModule`: `POST/GET/DELETE /webhooks/subscriptions`; `WebhookDeliveryService` subscribes to `'*'` on EventBus, HTTP-POSTs with HMAC-SHA256 `X-AIOpsXpert-Signature`, 3-attempt retry, auto-disables after 5 failures
  - [ ] Developer portal / API docs hosting — not implemented

## Implementation Context for Competitive Roadmap

This section describes how the current codebase supports the new competitive capabilities and where the implementation work is required.

### Existing platform foundations
- `libs/workflow` contains the core work order engine: work order creation, task generation, task transitions, SLA/shift handover, and offline sync behavior.
- `libs/assignment` contains the assignment engine: role-based worker selection, load scoring, idle detection, capacity checks, and supervisor-triggered preemption.
- `libs/integration` contains the foundation for connectors, payload mapping, retry behavior, and inbound integration orchestration.
- `libs/domain` defines domain-specific repository interfaces, errors, and aggregate/value types such as `WorkOrder`, `WoTask`, `Asset`, `Inspection`, `Vendor`, `MaintenanceSchedule`, and security models.
- `libs/database` implements TypeORM persistence for assets, work orders, work order history, inspections, calendars, and integrations while preserving domain/infrastructure separation.
- `apps/api` contains application orchestration in a service/controller pattern; `WorkOrderService` orchestrates workflow, repository calls, audit recording, and event publishing.

### Key implementation gaps

> **Status updated per May 16, 2026 coverage audit.** Most original gaps resolved; new prioritized gaps below. See [competitive_coverage_audit.md](docs/audits/competitive_coverage_audit.md) for full evidence.

Resolved since May 10:

- ~~Task persistence pending~~ — ✅ FIXED: TypeORM task repo (9KB) fully wired, `getTask()` no longer throws.
- ~~Worker/session data uses placeholder arrays~~ — ✅ FIXED: TypeORM workforce repo wired with real data.
- ~~Dashboard metrics stubbed with zeros~~ — ✅ FIXED: `DashboardService` uses real repo queries.
- ~~Tenant hard-coded to `tenant_demo`~~ — ✅ FIXED: `TenantContext` injected via request scope; zero `tenant_demo` references remain.
- ~~Integration stack has only MES connector~~ — ✅ Razorpay, Tally, Stripe connectors added.
- ~~PM auto-creation pending~~ — ✅ FIXED: `libs/preventive-maintenance` ships recurrence + recovery + lifecycle engines; PM service + cron + web pages all wired.
- ~~Reporting not implemented~~ — ✅ Backend done: `libs/reporting` engine, API + web pages (list/detail/builder/pm-analytics). Custom builder + AI queries still pending.

Remaining critical gaps:

- ~~Calibration Management — 0%~~ — ✅ FIXED (stale as of this audit): `libs/calibration` (engine, tolerance evaluation, certificate PDF generation) + `apps/api/src/modules/calibration/` (controller, service, cron) + domain `calibration.repository.ts` + mobile List/Record/History screens all shipped.
- **Audit DB persistence** — events flow through `EventBus` but still need explicit write-through to `audit_log` table (~55%).
- **GPS/Geofencing enforcement** — domain models + proximity logic exist; GPS accuracy validation middleware, travel tracking, and dispatch UI missing (~35%).
- **CI/CD pipeline** — still missing (no GitHub Actions / GitLab CI, Docker builds, staging env).
- **Mobile build pipeline** — iOS/Android build pipeline, push notifications (Firebase/APNs), mobile i18n still pending.

Resolved since May 26 (Sprint 6 Week 1 — Contract Credit Engine):

- ~~Vendor SLA credits not tracked~~ — ✅ Full end-to-end: `ContractCreditEngine` (pure, 4 models, 23 tests), `ContractCreditService` (`SlaBreached` listener → persist → publish), 8 REST endpoints (`GET/POST /credits/*`), `ContractCreditClient` in `libs/api-client`, credits panel in contracts page UI. Migration `1780000000000-AddContractCreditEvent` shipped.

Resolved since May 23 (StitchMES/Solvei8 gap closure):

- ~~OEE benchmarking~~ — ✅ `GET /oee/benchmark?groupBy=site|assetType`; `OeeBenchmarkWidget.tsx` on OEE page.
- ~~OEE consecutive-shift rule~~ — ✅ `OeeCronService.checkConsecutiveLowOee()` → `OeeThresholdBreached` event → `WorkOrderEventListenerService` auto-creates draft Maintenance WO.
- ~~Pending transfers widget~~ — ✅ `GET /assets/transfers/pending`; `PendingTransfersWidget.tsx` on assets page.
- ~~Sort/filter worker availability~~ — ✅ `status`, `skill`, `siteId`, `sortBy` query params + `WorkerAvailabilityPanel` filter controls.
- ~~Manual assignment override~~ — ✅ `POST /workforce/availability/assign`; "Assign" button per available worker.
- ~~Predictive WO auto-trigger~~ — ✅ `WorkOrderEventListenerService.onPredictiveRisk()` creates `WorkOrderType.Predictive` draft WO on `PredictiveRiskDetected`.
- ~~Root cause classification~~ — ✅ `RootCauseClassifierService`; `GET /predictive/root-cause`; enriches AnomalyDetected payload.
- ~~Procedure recommendation~~ — ✅ `ProcedureRecommendationService`; `GET /predictive/assets/:id/procedure-recommendations`.
- ~~Vendor performance scorecard~~ — ✅ `GET /masters/procurement/vendors/:id/performance`; derives SLA, contract value, expiry from `ServiceContract`.
- ~~Webhook registration~~ — ✅ `WebhooksModule`; `POST/GET/DELETE /webhooks/subscriptions`; `WebhookDeliveryService` delivers with HMAC-SHA256 signing and 3-attempt retry.

Resolved since May 18 (Sprint 5 + competitive gap closure):

- ~~Work request duplicate detection~~ — ✅ `findDuplicateOpenWorkOrder()` in `work-request.service.ts`; publishes `WorkRequestDuplicateWarning` event with `duplicateWorkOrderId` on the entity.
- ~~Automation max-rules enforcement~~ — ✅ `countActiveByTenant()` guard in `AutomationService.createRule()`: max 50 active rules per tenant.
- ~~Automation circular dependency~~ — ✅ `hasCircularDependency()` in `AutomationEngine` + `sourceRuleId` chain tracking in `AutomationEventHandlerService`; logs `circular_automation_blocked`.
- ~~Machine Transfer API missing~~ — ✅ `POST/GET /assets/:id/transfers` + `POST /assets/:id/transfers/:id/receive` wired in `asset.controller.ts`.
- ~~Worker Availability UI missing~~ — ✅ `WorkerAvailabilityPanel` embedded in `apps/web/src/app/workforce/page.tsx`.
- ~~Automation visual builder missing~~ — ✅ `apps/web/src/app/automations/` page + `/new` page exist.
- ~~i18n not wired~~ — ✅ `next-intl` middleware + 7 locale files + `LanguageSwitcher` fully wired on web.

### BA-style feature mapping to the codebase

#### AI-driven predictive maintenance and anomaly detection
- Build from `libs/workflow` and a new predictive engine library such as `libs/predictive`.
- Extend domain with `AssetHealth`, `ConditionMonitor`, `SensorEvent`, `AnomalyAlert`, and `PredictiveWorkOrderTrigger`.
- Use `libs/integration` for sensor/OT ingestion and `IntegrationOrchestrator` for payload mapping.
- Add repository interfaces in `libs/domain` and implementations in `libs/database`.

#### Mobile field guidance and knowledge capture
- Persist tasks, annotations, photos, and inspection items via missing `TaskRepository` and history repositories.
- Expand `WorkOrderService` and API routes in `apps/api` to support photo uploads, comments, and step-level guidance.
- Create a mobile UX story in `apps/mobile` to leverage current QR asset view endpoint and offline sync foundations.

#### Advanced resource planning and workforce scheduling
- Add workforce/crew scheduling models to domain and repository abstractions for `WorkerSession`, `Shift`, `Crew`, and `ScheduleSlot`.
- Expand `libs/assignment` to support calendar-based scheduling and workload planning beyond per-task assignment.
- Add a scheduling service in `apps/api` for shift handover, utilization reports, and critical path planning.

#### Vendor collaboration and external work-order management
- Finalize domain persistence for `Vendor`, `ServiceContract`, `PurchaseOrder`, and `ExternalWorkOrder`.
- Add APIs and workflows for vendor assignment, approval routing, and performance/SLA tracking.
- Leverage existing audit engine and event bus for vendor action logs and external task handoffs.

#### Enterprise-scale global operations
- Build multi-site KPIs and cross-site benchmarking queries using `libs/database` repositories.
- Add tenant-aware roles/permissions in `libs/auth` and enforce tenant isolation in all query methods.
- Use `apps/api` global filters/middleware to extract request/trace context and map it into `BaseResponse` and audit records.

#### IoT/OT sensor and condition-based maintenance integration
- Use `ConnectorRegistry` in `libs/integration` to register sensor/OT connectors.
- Add rule engine support in the workflow layer for condition-based triggers and alerts.
- Persist sensor event history and asset health scores in domain repositories.

#### Open integration ecosystem and connector marketplace
- Continue building `IntegrationOrchestrator` as the inbound event path and add outbound delivery connectors.
- Document connector registration, integration metadata, and mapping rules for enterprise users.
- Create import templates and migration adapters in `apps/api` for MaintainX data migration.

#### Enterprise security, compliance, and availability
- Continue with audit trails already recorded in `WorkOrderService` and expand audit persistence across all workflow actions.
- Add SSO/MFA and custom permission enforcement in `libs/auth` using delegation to centralized IAM.
- Add global exception filtering and structured log enrichment in `apps/api`.

#### Reporting and analytics
- Use current dashboard response model as a starting point; replace stubs with repository-backed metrics queries.
- Build a `ReportBuilder` domain service and expose it through API contracts once the analytics model is defined.
- Add scheduled report delivery and KPI alerting as new domain workflows.

#### Rapid onboarding and migration support
- Create an import service in `apps/api` and corresponding domain workflow for CSV/template imports.
- Define migration playbooks around existing MaintainX data shapes such as work orders, assets, parts, and vendors.
- Use the existing `IntegrationOrchestrator` for batch import and source-system onboarding.

### Recommended next product/BA steps
- Define the missing persistence boundaries first: `TaskRepository`, `WorkerRepository`, `VendorRepository`, `ReportingRepository`.
- Convert the hard-coded tenant usage in controllers into request-scoped tenant context.
- Prioritize the predictive maintenance and task persistence work because they unlock the strongest differentiation against MaintainX.
- Create a concise product implementation roadmap document that maps each competitive feature to one or more repository/engine deliverables.
