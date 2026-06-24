# 90-Day Plan: AIAgentechX MMS → Best-in-Class CMMS

## Context

**Why this plan exists.** Three planning inputs converge on the same conclusion:

1. **`competitive_analysis.md`** (May 8, 2026) frames AIAgentechX MMS as "spec stronger than both UpKeep and MaintainX in 6 areas, but ~30% built." Stated bottleneck: execution speed.
2. **`extended_competitor_analysis.md`** widens the field to 12 competitors (Facilio, Limble, Fiix, eMaint, Tractian, StitchMES, Solvei8, Oxmaint, Maintainly, Infizo). Key finding: **no competitor globally offers calibration + intelligent assignment + GMP/21 CFR compliance at Indian SMB pricing.**
3. **`FEATURES.md`** is a 1,008-line spec/tracker. Most of the core platform shows `[x]` (shipped), but key engines and India-specific features are pending.

**Reality on the ground** (verified via codebase exploration just now) is materially better than the May 8 audit:

- **API**: ~30 NestJS modules including `work-order`, `calibration` (with cron), `escalation`, `iot` (MQTT + HMAC webhooks), `preventive-maintenance` (with cron), `field-service` (GPS validation guard), `oee`, `predictive`, `automations`, `procedures`, `notifications`, `audit`.
- **Web**: 30+ real Next.js pages with live data fetching (Work Orders, Assets, Calibration, IoT, Predictive, OEE, Reports/Builder, Field Service, Migration).
- **Mobile**: 15 React Native screens + working offline sync engine with exponential-backoff retry and version-based conflict resolution.
- **Libs**: 25 libraries. Substantive: `database` (7.7K LOC, 49 repos), `domain` (2.6K LOC, 44 interfaces), `workflow` (1.7K LOC), `preventive-maintenance` (767), `assignment` (572). Tests: 25 spec files (13 engine-level).

**Actual state is ~65–75% of core features, not 30%.** The real blockers are different from what the May 8 audit identified:

- **Production gates missing**: no DB migrations, JWT signature isn't verified, no architecture lint, no staging env.
- **Thin engines**: `calibration` (185 LOC), `audit` (97), `notification` (149), `reporting` (110), `predictive` (103), `feature-flags` (80), `cache` (5 — stub).
- **Two missing repo implementations**: `AssetTransferRepository`, core `CalibrationRepository`.
- **Scaffold pages**: Sites, Workforce, Vendors, Templates, Payments, Financials, Calendar are UI shells.
- **India launch stack absent**: no WhatsApp, no Tally, no GST invoicing, no UPI/Razorpay subscriptions, Telugu/Hindi locale files exist but aren't wired.
- **IoT pipeline is thin**: device + MQTT ingest work, but no time-series storage decision, no threshold-rules engine that auto-creates work orders, no power-consumption dashboard widgets.

**User direction (just confirmed):**
- **Horizon**: 90 days to first paying customers.
- **GTM**: India-first, then global.
- **Differentiation**: Calibration/Compliance moat **and** Intelligent Assignment + Field Service.
- **Hard constraint**: IoT data ingestion (power meters, vendor sensors already deployed in Indian factories) must be production-ready in 90 days, not deferred.

**Intended outcome**: A production-deployable CMMS that (a) closes paid pilots in Indian manufacturing within 90 days, (b) defends its calibration + field-service + IoT moat, and (c) leaves clean foundations for global enterprise + AI parity in months 4–9.

---

## Strategic Sequencing

```
Weeks 1–2  : Sprint 0 — Production Gates (cannot ship without these)
Weeks 3–4  : Sprint 1 — IoT Pipeline + Calibration Moat
Weeks 5–6  : Sprint 2 — Field Service Dispatch + Intelligent Assignment UI
Weeks 7–8  : Sprint 3 — India Launch Stack (WhatsApp, Tally, GST, Telugu/Hindi)
Weeks 9–10 : Sprint 4 — Acquisition + Billing (Free tier, onboarding, Razorpay/UPI, ROI calc)
Weeks 11–12: Sprint 5 — Pilot Hardening (load test, observability, runbooks, first paying deploy)
```

Each sprint has a "definition of done" that gates the next.

---

## Sprint 0 (Weeks 1–2): Production Gates

**Goal**: Make the system safe to point a paying customer at.

### Database migrations baseline
- Generate initial migration from current TypeORM entities. Migrations directory is referenced in config but empty.
- File: `libs/database/src/migrations/` (create) + `libs/database/src/data-source.ts` (already configured to read this path).
- Add `npm run migration:generate`, `migration:run`, `migration:revert` scripts to root `package.json`.
- Wire `migration:run` into `.github/workflows/deploy.yml` between `build` and the deploy step.
- Add the existing PR-gate workflow `.github/workflows/migrations.yml` to staging as well.

### JWT signature verification
- Critical files: [libs/auth/src/index.ts](libs/auth/src/index.ts), [libs/auth/src/demo-token.ts](libs/auth/src/demo-token.ts).
- `decodeIamToken()` currently decodes without verifying. Add RS256 verification against `IAM_JWKS_URL` (preferred) or `IAM_PUBLIC_KEY` env var, using `jsonwebtoken` (already a dep) + `jwks-rsa`.
- Add `IamAuthGuard` in `apps/api/src/guards/iam-auth.guard.ts` and register globally in [apps/api/src/app.module.ts](apps/api/src/app.module.ts) with `@Public()` decorator to whitelist public endpoints (work request portal, health).
- Keep `demo-token.ts` for local dev only — gate by `NODE_ENV !== 'production'`.

### Tenant isolation enforcement + test suite
- Reuse `TenantContext` (already injected request-scoped per audit) — every repository call already takes `tenantId`. Add a generic test fixture in `tests/tenant-isolation/` that seeds two tenants and asserts every public repo method on `libs/database` returns only the calling tenant's rows (including paginated/aggregated queries).
- Run as a CI gate.

### Architecture lint enforcement
- Add `dependency-cruiser` (`npm i -D dependency-cruiser`) with config at `.dependency-cruiser.cjs`. Rules:
  - `libs/domain` MUST NOT import `@nestjs/*`, `typeorm`, `libs/database`.
  - `libs/workflow`, `libs/assignment`, `libs/audit`, `libs/preventive-maintenance`, `libs/calibration` MUST NOT import `@nestjs/*`, `typeorm`, `express`, `kafkajs`, `ioredis`.
  - `libs/database` MAY import `libs/domain`.
- Wire `depcruise --validate` into the CI test job in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

### Audit DB write-through
- File: `libs/audit/src/audit.engine.ts` (97 LOC currently). Events flow through `EventBus` but explicit DB write to `audit_log` is incomplete (FEATURES.md May 16 audit, ~55%).
- Add an `AuditLogPersistenceSubscriber` in `apps/api/src/modules/audit/` that subscribes to all domain events and writes through to the existing `audit_log` TypeORM repo (`libs/database/src/repositories/typeorm-audit-log.repository.ts`).

### Health endpoints
- File: `apps/api/src/modules/health/` (already scaffolded). Implement `/health` (liveness, returns 200 if process up) and `/readiness` (checks Postgres + Redis + Kafka). Wire to Docker `HEALTHCHECK` and the deploy workflow.

### Staging environment
- Add a `staging` step in `.github/workflows/deploy.yml` that deploys `main` to staging first, runs the smoke suite (below), then promotes to production on success.
- DigitalOcean droplet for staging (or use existing infra path defined in [DEPLOYMENT.md](DEPLOYMENT.md)).

### Definition of done (Sprint 0)
- `npm run migration:run` succeeds on a fresh Postgres.
- A forged/unsigned JWT is rejected with 401; a valid IAM-signed JWT works end-to-end.
- `depcruise --validate` runs in CI and fails on a deliberate violation.
- Tenant isolation test suite passes for all 49 repositories.
- `/readiness` returns 503 when Postgres is killed, 200 when restored.
- Staging URL deploys automatically from `main`.

---

## Sprint 1 (Weeks 3–4): IoT Pipeline + Calibration Moat

**Goal**: Ship the two defensible differentiators (Calibration, IoT power-meter ingestion) to production-grade.

### IoT pipeline expansion (your hard constraint)
- Current state: `libs/iot` (153 LOC, thin), `apps/api/src/modules/iot/` has MQTT webhook + HMAC-validated ingest, web page exists at `/iot/devices` with sensor charts.
- **Time-series storage decision**: Add TimescaleDB extension to the existing Postgres (no new DB; just a hypertable migration). Create `meter_reading` hypertable partitioned by `tenant_id, asset_id, time`. Reuse existing `MeterReadingRepository` (interface in `libs/domain`, impl in `libs/database` — verify implementation, add if missing).
- **Vendor connector pack**: Add connectors in `libs/integration/src/connectors/` for the three most-used Indian factory protocols: **Modbus TCP**, **OPC-UA**, and **MQTT/Sparkplug B**. Each connector reuses the existing `ConnectorRegistry` pattern. One generic webhook adapter for Schneider EcoStruxure / Siemens MindSphere / Delta DIAEnergie style REST APIs.
- **Threshold-rule engine**: Extend `libs/workflow`'s `AutomationEngine` to handle IoT events — `WHEN meter_reading.value > threshold FOR duration THEN create_work_order(...)`. Reuse `AutomationRule` (already shipped).
- **Power-consumption dashboard widget**: Add to `apps/web/src/app/iot/page.tsx` — kWh/day per asset, top-10 consumers, anomaly band. Reuse Recharts (already in deps via the existing charts).
- **Energy KPI in OEE**: Extend `libs/reporting` to compute energy-per-good-piece using `meter_reading` joined with `production_run` (entity already exists).

### Calibration moat completion
- Current state: `libs/calibration` (185 LOC, thin) + API module + cron + web pages `/calibration`, `/calibration/[id]`, `/calibration/certificates`, `/calibration/new` + mobile screens (List/Record/History).
- **Missing**: core `CalibrationRepository` TypeORM implementation (only `calibration-certificate`, `calibration-schedule`, `calibration-record` impls exist). Add `libs/database/src/repositories/typeorm-calibration.repository.ts`.
- **Flesh out `libs/calibration`**: certificate PDF generation (ISO 17025 layout) using `pdfkit`; due-date drift calculation with tolerance windows; "out of calibration" propagation to dependent work orders.
- **Web**: certificate viewer + bulk schedule import on `/calibration/certificates` page.
- **Mobile**: signature capture in `CalibrationRecordScreen`.
- **Tests**: extend `libs/calibration/src/calibration.engine.spec.ts` (108 LOC currently) to cover certificate generation, tolerance windows, and out-of-cal propagation.

### Asset transfer (closes the second missing repo)
- Add `libs/database/src/repositories/typeorm-asset-transfer.repository.ts` against the existing interface in `libs/domain/src/asset-transfer.repository.ts`.
- Add `/assets/[id]/transfers` web page; mobile receive screen for chain-of-custody (required for calibrated instruments per ISO 17025).

### Definition of done (Sprint 1)
- A Modbus/OPC-UA/MQTT simulator can push 1,000 readings/min into the API and they land in TimescaleDB.
- An automation rule "power > 50 kW for 10 min" auto-creates a work order assigned by the assignment engine.
- A calibration certificate PDF generates from a completed `calibration_record` and shows on the asset detail page.
- Asset transfers persist and show in audit trail.

---

## Sprint 2 (Weeks 5–6): Field Service Dispatch + Assignment UI

**Goal**: Convert the strongest under-exposed engine (libs/assignment, 572 LOC + GPS guard already shipped) into something supervisors and dispatchers can actually use.

- **GPS accuracy validation middleware**: The decorator + guard exist in `apps/api/src/modules/field-service/`. Add the accuracy-rules enforcement listed in `FEATURES.md` (rejection thresholds, time-window checks) and travel-tracking persistence. Critical file: [apps/api/src/modules/field-service/gps-validation.guard.ts](apps/api/src/modules/field-service/gps-validation.guard.ts).
- **Field service dispatch page**: `apps/web/src/app/field-service/page.tsx` (currently scaffold). Add map view (Leaflet + OSM tiles to avoid Google Maps spend) with real-time technician pins driven by `WorkerSession.lastHeartbeat` + drag-to-assign onto open work orders.
- **Worker/Mechanic Availability Dashboard** (from Solvei8 gap analysis): a panel on `/workforce` showing every technician's status from `WorkerSession`. Critical file: `apps/web/src/app/workforce/page.tsx` (currently scaffold) — wire to existing `WorkerSession` data, no new domain model needed.
- **Travel log viewer**: surface the existing `travel-log` repo on the work order detail page.
- **SELECT FOR UPDATE double-assignment prevention**: marked `[ ]` in FEATURES.md, single point fix in `libs/database/src/repositories/typeorm-task.repository.ts` `claim()` method. Add a concurrency unit test in `libs/assignment/src/assignment.engine.spec.ts`.
- **Vendors/Sites/Templates pages**: convert from scaffolds to real CRUD using the existing repositories and `libs/api-contracts` types.

### Definition of done (Sprint 2)
- Dispatcher can see all field technicians on a map and reassign by drag.
- Travel logs and GPS proof are attached to closed work orders.
- Concurrent assignment race test passes 1,000 iterations without double-assignment.

---

## Sprint 3 (Weeks 7–8): India Launch Stack

**Goal**: Make MMS the most India-relevant CMMS in the market — none of the 12 analyzed competitors offer this combination.

- **WhatsApp Business API connector**: add `libs/integration/src/connectors/whatsapp-cloud.connector.ts` using Meta Cloud API (no third-party reseller fees for pilot). Templates: task assignment, SLA warning, PM reminder, approval request. Inbound "DONE" reply parser to mark tasks complete. Subscribe to existing notification events in `libs/notification`.
- **Flesh out `libs/notification` (149 LOC)**: channel router that picks WhatsApp → Push → Email → SMS based on per-user preferences. Add `NotificationPreference` model (exists per FEATURES.md plan); render via the existing `InAppNotificationRepository`.
- **Telugu + Hindi UI wiring**: locale files exist at `apps/web/src/locales/{te,hi,en,bn,si}.json`. Wire `next-intl` middleware + `useTranslations` hook into all production pages. Mobile: add `i18next` + `react-i18next` with auto-detect + manual override in `SettingsScreen`.
- **Tally ERP connector**: `libs/integration/src/connectors/tally.connector.ts` using Tally XML API. Outbound: completed WO costs → journal voucher. Inbound: vendor master sync.
- **GST-compliant vendor invoicing**: extend `Vendor` and `PurchaseOrder` entities with `gstin`, `hsnSac`, `stateCode`. Auto-compute CGST/SGST vs. IGST based on tenant state vs. vendor state. Add monthly GST summary report in `libs/reporting`.
- **Indian Factory Act checklist templates**: seed `ChecklistTemplate` rows on tenant onboarding when `country = 'IN'` — Factory Act 1948 §21 fencing, Boiler Act, PESO, PCB compliance.

### Definition of done (Sprint 3)
- Assigning a task triggers a WhatsApp message to the technician's phone (in Telugu if locale = `te`).
- Technician's WhatsApp reply "DONE" marks the task complete.
- A PO with Maharashtra vendor + Andhra Pradesh tenant shows IGST 18%; same-state shows CGST 9% + SGST 9%.
- Telugu locale switches every visible string on web and mobile.

---

## Sprint 4 (Weeks 9–10): Acquisition + Billing

**Goal**: Self-serve adoption funnel + paid conversion.

- **Free tier + plan enforcement**: complete `apps/api/src/modules/pricing/` (currently skeleton with guard). Plan config in `TENANT_CONFIG` (tenant-config entity exists). Enforce limits: free tier = 1 site, 3 users, unlimited WOs (acquisition hook).
- **Razorpay subscriptions + UPI Autopay**: Razorpay connector already exists in `libs/integration` per FEATURES.md — wire to a subscriptions table and the `/settings/billing` web page.
- **Onboarding wizard**: full-screen overlay on first login: Create site → Add asset → Create WO → Assign → Complete. Reuse existing endpoints. New file: `apps/web/src/app/onboarding/page.tsx`. Track via `OnboardingProgress` (new domain model).
- **Sample data seeding endpoint**: `POST /tenants/seed-sample-data` — 1 site, 5 industry-aware assets, 3 WOs, 2 PM schedules, 2 workers. Tag with `isSampleData: true` for bulk-delete.
- **ROI calculator**: public marketing page at `apps/web/src/app/(marketing)/roi-calculator/page.tsx`. Pure form + math (no API). Lead capture submits to existing `WorkRequest` portal endpoint as a "lead" tag.
- **Feature flags** real implementation: `libs/feature-flags/src/feature-flag.service.ts` against the existing `FeatureFlag` entity + tenant-scoped evaluation. Used to gate every new feature shipping in sprints 1–4 so we can dark-launch.

### Definition of done (Sprint 4)
- New tenant signs up → onboarding wizard → seeds sample data → creates first real WO in ≤10 minutes.
- Free tier blocks adding a 4th user with an upgrade CTA.
- Razorpay UPI Autopay charges a test subscription successfully.
- ROI calculator generates a tweetable result and captures the lead.

---

## Sprint 5 (Weeks 11–12): Pilot Hardening + First Paying Deploy

**Goal**: Run two paid pilots in Vizag-area factories without surprises.

- **Redis caching layer**: flesh out `libs/cache` (currently 5 LOC stub). Targets: dashboard metrics (TTL 30s), asset lists (60s), tenant config (5min). Use existing `ioredis` dep.
- **Load test**: K6 scripts in `tests/load/`. Scenario: 50 concurrent users, 5K assets, 1K open WOs, 30 WO creates/min (Indian SMB scale, not enterprise). Fail at p99 > 2s or error rate > 0.5%.
- **Structured JSON logging + OpenTelemetry**: wire Pino in `apps/api/src/main.ts` with `requestId`, `tenantId`, `traceId` from existing `TenantContext`. Export OTLP traces to a Tempo/Jaeger instance (env-configurable).
- **DLQ + heartbeat for connectors**: required for WhatsApp + Tally + Modbus reliability. Add to `libs/integration`.
- **Runbooks**: `docs/runbooks/` — db-failover, event-bus-lag, connector-failure, tenant-data-corruption, hotfix.
- **OpenAPI/Swagger docs**: auto-generated from `libs/api-contracts`. Host at `/docs` (Swagger UI) on the public-api module.
- **First two paying pilots**: deploy to two Vizag factories; daily standups with on-site adoption tracking; close out the 90-day plan with signed contracts.

### Definition of done (Sprint 5 / 90-day)
- Load test green at SMB scale.
- Two paid pilots live, both completing ≥30 WOs/week each.
- Tracing waterfall visible end-to-end (HTTP → service → engine → repo → DB).
- `/docs` shows full public API surface.

---

## Critical Files & Existing Code to Reuse

| Need | Reuse, don't rebuild |
|---|---|
| Tenant context everywhere | `apps/api/src/middleware/tenant.middleware.ts` (shipped) + `libs/domain/src/tenant-context.ts` |
| WO lifecycle | `libs/workflow` (1.7K LOC, complete) — extend, don't fork |
| Assignment selection | `libs/assignment` engine (572 LOC) — only UI/middleware is missing |
| PM scheduling | `libs/preventive-maintenance` (767 LOC) — done |
| Audit events | `libs/audit` + existing `audit_log` repo + EventBus |
| Event abstraction | `libs/event-bus` (in-memory + Kafka impls already exist) |
| Connector framework | `libs/integration` + `ConnectorRegistry` (used by MES, Razorpay, Tally, Stripe already) |
| Offline sync | `apps/mobile/src/offline/sync-engine/` (exponential backoff, version conflict resolution — done) |
| SLA + business calendar | `libs/workflow/src/sla.engine.ts` (timezone-aware, 7 specs passing) |
| API contracts | `libs/api-contracts` (1.6K LOC) — all new endpoints use these DTOs |
| TypeORM base | `libs/database` (49 repos, BaseEntity with soft delete) |
| GPS guard | `apps/api/src/modules/field-service/gps-validation.guard.ts` (extend) |
| Feature flags | `libs/feature-flags` (interface ready, needs service impl) |

---

## Explicitly Out of Scope for 90 Days

Defer the following to months 4–9 — not because they're unimportant but because they don't move the 90-day pilot needle:

- AI work-order drafting (Nova/CoPilot parity) — `libs/ai` not created. Add in month 4.
- Anomaly detection + predictive maintenance ML — keep `libs/predictive` thin.
- No-code workflow builder (UpKeep Studio) — explicitly off-strategy per `competitive_analysis.md`.
- EHS/Safety module — UpKeep-specific bet.
- Public training/academy + community forum.
- SOC 2 / ISO 27001 certification work (start preparation in month 4 — needed for enterprise GTM phase).
- Full IoT marketplace (Tractian-style sensor sales) — start with software-only ingest.
- ES/FR/PT locales — only EN, TE, HI for India launch.

---

## Verification Plan

End-to-end smoke that gates each sprint:

1. **Sprint 0**: `npm test`, `npm run test:integration:db`, `depcruise --validate`, tenant-isolation suite, unsigned-JWT rejection test — all green in CI.
2. **Sprint 1**: 
   - Run `tests/load/iot-ingest.k6.js` pushing 1K readings/min from a simulated Modbus device → verify rows in `meter_reading` hypertable.
   - Manually: complete a calibration record on mobile → certificate PDF generates → asset card shows "calibrated until DD/MM/YYYY".
3. **Sprint 2**:
   - Browser: open `/field-service`, drag a technician pin onto an open WO → API call succeeds → mobile receives assignment push within 5s.
   - Concurrency: `tests/concurrency/double-assign.spec.ts` — 1,000 parallel claims of the same task, exactly one succeeds.
4. **Sprint 3**:
   - WhatsApp: assign a task to a real number in the Meta sandbox → message received in Telugu → reply "DONE" → task closes.
   - GST: create a PO across state lines → IGST applied; same state → CGST+SGST. Manual cross-check against a GSTR-2A sample.
5. **Sprint 4**:
   - Fresh tenant signup → onboarding wizard completes → sample data visible → first WO created in <10 min (measure with PostHog or analytics stub).
   - Razorpay test mode: complete a UPI Autopay subscription → webhook lands → plan tier upgraded in `TENANT_CONFIG`.
6. **Sprint 5**:
   - K6 load test green: p99 < 2s at 50 VUs.
   - `/docs` Swagger UI lists all public endpoints with example payloads.
   - Two Vizag pilots running ≥30 WOs/week each for 2 consecutive weeks.

---

## Decision Log

These are the non-obvious calls being made here. Flagged so they can be revisited if assumptions change.

1. **Postgres + TimescaleDB extension over a separate InfluxDB**. Keeps ops surface small; sufficient for SMB factory volumes (≤10K readings/min/tenant). Revisit if a customer pushes >100K/min.
2. **OSM/Leaflet over Google Maps**. Zero per-call cost for pilot; later swap to Google or Mapbox per enterprise customer demand.
3. **Meta WhatsApp Cloud API direct, not Gupshup/Twilio**. Lower per-message cost during pilot; Gupshup makes sense only if we need a BSP for template approvals at scale.
4. **No AI in 90 days**. AI parity (Nova/CoPilot) is real table-stakes by 2026 but doesn't close India-SMB pilots. Pilots close on calibration + WhatsApp + Telugu + Tally. AI is sprint 7 (month 4).
5. **Two pilots, not ten**. Depth over breadth in 90 days — co-located pilots in Vizag let the team fix issues same-day and write the playbook for scale-out.
6. **Telegram/SMS deferred**. WhatsApp covers ~95% of Indian factory floor comms. Add SMS as fallback inside the existing notification router; skip Telegram for now.
