# MMS Competitive Readiness Audit

> **Snapshot from May 2026.** Kept for reference; it does not describe the current status. For that, see [FEATURES.md](../../FEATURES.md) and the open issues.

> **Date:** 2026-05-10  
> **Source files:** [extended_competitor_analysis.md](../business/extended_competitor_analysis.md) · [FEATURES.md](../../FEATURES.md)

---

## Executive Summary

Your competitor analysis claims **16 differentiating features** that MMS either has or plans. After auditing `FEATURES.md` against every claim, here's the reality:

| Readiness Level | Count | % |
|---|---|---|
| ✅ **Production-Ready** (domain + DB + API + UI) | **3** | 12% |
| 🔧 **Backend Built, Frontend/Tests Missing** | **8** | 32% |
| 📋 **Planned Only** (domain model exists, no real implementation) | **9** | 36% |
| ❌ **Not Started At All** | **5** | 20% |

> [!CAUTION]
> **You are NOT ready to compete.** The competitor analysis marks features like Calibration Management, Intelligent Assignment, and GPS/Geofencing as ✅🏆 (best-in-class), but most of these are only partially implemented — backend engines exist without persistence, UI, or tests. No customer can use them today.

---

## Feature-by-Feature Reality Check

### 🏆 Your Claimed Differentiators (vs ALL 12 Competitors)

These are the features the competitor analysis says **NOBODY else has** — your moats. Let's see if they're actually built.

| # | Feature Claimed | Competitor Analysis Status | FEATURES.md Reality | Verdict |
|---|---|---|---|---|
| 1 | **Calibration Management** | ✅🏆 Best-in-class, zero competitors | Not mentioned anywhere in FEATURES.md | ❌ **NOT IMPLEMENTED** — Your #1 differentiator doesn't exist in code |
| 2 | **Intelligent Assignment** | ✅🏆 Best-in-class | Engine exists in `libs/assignment` with load scoring + skill matching. BUT: worker/session data uses placeholder arrays, not real repos | 🔧 **Engine built, not production-ready** |
| 3 | **GMP/21 CFR Part 11 Compliance** | ✅🏆 Best-in-class | `AuditLog` + `ElectronicSignature` engine exist. Audit persistence is **in-memory only**. No database persistence. | 🔧 **Partially built, not functional** |
| 4 | **GPS/Geofencing** | ✅🏆 Only MMS + Facilio have it | `PhysicalSite` model has geofencing + SiteType. GPS accuracy rules **not implemented**. | 🔧 **Domain model only** |
| 5 | **WhatsApp Business API** | 📋 Planned — zero competitors have it | Planned in FEATURES.md. Not started. | ❌ **Not started** |
| 6 | **Telugu + Hindi UI** | 📋 Planned — zero competitors have it | Planned in FEATURES.md. Not started. | ❌ **Not started** |
| 7 | **INR Pricing (₹500/user/mo)** | ✅ Listed | This is a business decision, not a code feature | ✅ **Ready** (pricing is a config) |

> [!WARNING]
> **Calibration Management** — listed as your #1 unique differentiator across ALL 12 competitors — has **zero implementation**. No domain model, no TypeORM entity, no API, no UI. The `libs/calibration` library doesn't exist. This is the single biggest gap.

---

### Core CMMS Features (Table-Stakes — Must Have to Sell)

| # | Feature | Competitor Status | FEATURES.md Status | Verdict |
|---|---|---|---|---|
| 1 | **Work Orders** | All competitors: ✅ | Domain + TypeORM + API ✅. Dashboard UI beyond `/dashboard` **pending**. Mobile **pending**. | 🔧 **Backend done, frontend incomplete** |
| 2 | **PM Scheduling** | All competitors: ✅ | Domain model defined. Auto-create logic **pending**. No API endpoints. No UI. | 📋 **Domain model only** |
| 3 | **Asset Management** | All competitors: ✅ | Marked [COMPLETED] — domain, TypeORM, API, geofencing, transfer, downtime, soft-delete all done | ✅ **Complete** |
| 4 | **Parts Inventory** | UpKeep/MaintainX: ✅ | Domain + TypeORM + API scaffolded. `libs/inventory` library **not created**. UI **pending**. Business rules **not implemented**. | 🔧 **Partially built** |
| 5 | **Mobile + Offline** | Most competitors: ✅ | `EdgeEvent` model + offline sync flow exist. GPS rules **pending**. Full mobile app UX **incomplete**. | 🔧 **Foundation built, not complete** |
| 6 | **Vendor Management** | Most competitors: ✅ | Domain + TypeORM + API + WO auto-check **completed** | ✅ **Complete** |
| 7 | **Checklist/Task Templates** | UpKeep/MaintainX: ✅ | Domain models + task generation/sorting in `libs/workflow` ✅. API endpoints **pending**. | 🔧 **Engine built, API pending** |
| 8 | **SLA Engine** | Your claim: enterprise-grade (70/90/100% thresholds) | SLA alert thresholds ✅. Business calendar ✅. SLA calcs with business hours ✅. | ✅ **Mostly complete** |
| 9 | **Audit Trail** | Required for compliance | AuditLog + ElectronicSignature exist. Persistence **in-memory only** — not written to DB. | 🔧 **Engine built, not persisted** |

---

### India-Specific Market Features

| # | Feature | Why (from competitor analysis) | Status | Verdict |
|---|---|---|---|---|
| 1 | **WhatsApp Business API** | India's de facto factory comms. Zero competitors have it. | Detailed spec in FEATURES.md. Zero code. | ❌ **Not started** |
| 2 | **Telugu + Hindi Locale** | Vizag technicians. Zero competitors. | Spec in FEATURES.md. No locale files created. | ❌ **Not started** |
| 3 | **Indian Factory Act Templates** | Oxmaint gap. Indian regulatory requirement. | Spec in FEATURES.md. No templates created. | ❌ **Not started** |
| 4 | **Tally ERP Connector** | 80% of Indian companies use Tally | Spec in FEATURES.md. Zero code. `libs/integration` framework exists. | ❌ **Not started** |
| 5 | **GST-Compliant Invoicing** | CGST/SGST/IGST mandatory in India | Spec in FEATURES.md. Zero code. | ❌ **Not started** |
| 6 | **UPI/Razorpay Payments** | Indian SMBs prefer UPI | Spec in FEATURES.md. Razorpay + Tally connector work referenced in conversations. | 📋 **Scaffolded** |

---

### Features Learned from StitchMES & Solvei8 (Competitive Gaps)

| # | Feature | Source Competitor | Status | Verdict |
|---|---|---|---|---|
| 1 | **OEE Tracking** | StitchMES ✅, Solvei8 ✅ | Detailed spec in FEATURES.md (domain model, API, dashboard). Zero code. | ❌ **Not started** |
| 2 | **Machine Transfer Mgmt** | Solvei8 ✅ | Spec in FEATURES.md. `AssetTransferLog` domain model exists in `libs/domain`. TypeORM + logic **pending**. | 📋 **Domain model only** |
| 3 | **Worker Availability Dashboard** | Solvei8 ✅ | Spec in FEATURES.md. `WorkerSession` domain model exists. Real data **not wired** (placeholder arrays). | 📋 **Domain model only** |
| 4 | **Escalation Matrix** | Solvei8 ✅ | Detailed spec in FEATURES.md. Zero code. | ❌ **Not started** |

---

### Advanced / Enterprise Features

| # | Feature | Status | Verdict |
|---|---|---|---|
| 1 | **AI Assistant** | Marked as post-core roadmap. No `libs/ai` library. | ❌ Not started |
| 2 | **IoT/Sensors** | Marked as post-core. MES connector sample exists. | 📋 Foundation only |
| 3 | **Notification System** | `libs/notification` library created. TypeORM + API scaffolded. UI **pending**. | 🔧 Backend scaffolded |
| 4 | **Custom Reporting** | `libs/reporting` library created. TypeORM + API scaffolded. UI + real metrics **pending**. | 🔧 Backend scaffolded |
| 5 | **Workflow Automation** | `AutomationRule` domain + TypeORM + API scaffolded. `AutomationEngine` **not built**. UI **pending**. | 🔧 Partially built |
| 6 | **i18n** | Planned. `next-intl` referenced but no locale files. | ❌ Not started |
| 7 | **Public API** | API versioning + API key model + TypeORM done. Rate limiting, docs, key management UI **pending**. | 🔧 Partially built |
| 8 | **Procedure/SOP Library** | Domain + TypeORM + API scaffolded. UI + versioning logic + mobile **pending**. | 🔧 Backend scaffolded |
| 9 | **Work Request Portal** | Domain + TypeORM + API + Web pages done. Business rules **pending**. | 🔧 Mostly built |
| 10 | **Free Tier / Freemium** | Planned in FEATURES.md. Feature flags system built. | 📋 Foundation only |

---

## Critical Infrastructure Gaps

These aren't features but are blockers for going to production:

| Gap | Impact | Status |
|---|---|---|
| **Tenant hard-coded to `tenant_demo`** | Multi-tenancy is broken | `TenantContext` middleware exists but NOT injected into services/repos |
| **Audit persistence in-memory only** | Compliance claims are false | Engine built, DB persistence missing |
| **Dashboard metrics stubbed with zeros** | Demo looks broken | API exists, real queries missing |
| **Worker/session data: placeholder arrays** | Assignment engine can't work | Domain models exist, repos not wired |
| **Task persistence missing** | Work orders incomplete | `TaskRepository` throws on `getTask()` |
| **Global exception filter missing** | Errors leak stack traces | Spec'd in ERROR_HANDLING.md, not built |
| **No CI/CD pipeline** | Can't ship | Not mentioned in FEATURES.md |
| **No tests passing** | Quality unknown | Build errors referenced in recent conversations |

> [!IMPORTANT]
> The **Assignment Engine** — your 2nd biggest differentiator — uses **placeholder arrays** for workers and sessions. It literally cannot assign real workers because the data pipeline isn't connected. The engine logic is sound, but it has no real data to work with.

---

## Competitive Readiness Score by Competitor

| Competitor | Threat Level | Can You Win Today? | Why / Why Not |
|---|---|---|---|
| **Oxmaint** (direct India competitor) | 🟠 MEDIUM | ❌ **No** | They have a working product with INR pricing. Your depth advantages (calibration, assignment, compliance) are not implemented yet. |
| **StitchMES** (apparel India) | 🟠 MEDIUM | ❌ **No** | Their maintenance module is shallow but **works**. Your deeper features don't exist in production. |
| **Solvei8** (Factory OS India) | 🟠 MEDIUM | ❌ **No** | They have 48hr offline, push notifications, and auto-assignment working. You have better architecture but no working product. |
| **Facilio** (Chennai, $52M) | 🔴 HIGH | ❌ **No** | Different segment (FM vs manufacturing), but if they pivot, you have nothing shipping. |
| **UpKeep / MaintainX** | 🟢 LOW (India) | N/A | Not competing in India. But their feature depth is 5x yours. |

---

## Priority Action Plan — What to Build First

### 🔴 Phase 0: Make the Product Work (2-3 weeks)

Without these, you cannot demo to a single customer:

1. **Wire tenant context** — Replace all `tenant_demo` with `TenantContext`
2. **Wire task persistence** — `TaskRepository` implementation so work orders actually work end-to-end
3. **Wire worker/session repos** — Assignment engine needs real data
4. **Wire audit persistence** — Write audit logs to DB (compliance claims require this)
5. **Replace dashboard stubs** — Real metrics from repository queries
6. **Fix build errors** — Ensure `npm run build` passes cleanly

### 🟠 Phase 1: Ship MVP Differentiators (4-6 weeks)

These are your claimed moats — without them you have no story:

1. **🏆 Calibration Management** — Create `libs/calibration`, domain models, TypeORM, API, basic UI. This is your #1 differentiator and has ZERO code.
2. **Assignment Engine → Production** — Connect to real worker repos, test with real data
3. **GMP/21 CFR Compliance** — Persist audit logs, electronic signatures to DB
4. **Mobile App MVP** — Work order execution flow (assign → accept → start → complete)
5. **PM Scheduling** — API endpoints + auto-create logic

### 🟡 Phase 2: India Market Features (4-6 weeks)

1. **WhatsApp Business API** — via `libs/notification`
2. **Telugu + Hindi Locales** — locale files + next-intl setup
3. **Razorpay/UPI Payments** — subscription billing
4. **Tally ERP Connector** — via `libs/integration`

### 🟢 Phase 3: Competitive Parity (6-8 weeks)

1. **OEE Tracking** — critical India factory KPI
2. **Worker Availability Dashboard**
3. **Escalation Matrix**
4. **Notification System UI**
5. **Custom Reporting UI**

---

## Summary Scorecard

```
                        COMPETITOR ANALYSIS CLAIMS vs REALITY
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  Calibration Management (🏆 #1 differentiator)     ████░░░░  0% │
│  Intelligent Assignment (🏆 #2 differentiator)     ██████░░ 60% │
│  GMP/21 CFR Compliance  (🏆 #3 differentiator)     █████░░░ 50% │
│  GPS/Geofencing         (🏆 #4 differentiator)     ████░░░░ 30% │
│  Work Orders            (table stakes)             ███████░ 75% │
│  Asset Management       (table stakes)             ████████ 95% │
│  PM Scheduling          (table stakes)             ███░░░░░ 20% │
│  Parts Inventory        (table stakes)             █████░░░ 40% │
│  Mobile + Offline       (table stakes)             ████░░░░ 35% │
│  SLA Engine             (competitive edge)         ███████░ 80% │
│  Vendor Management      (table stakes)             ████████ 95% │
│  WhatsApp Integration   (India moat)               ░░░░░░░░  0% │
│  Telugu/Hindi UI        (India moat)               ░░░░░░░░  0% │
│  OEE Tracking           (competitive gap)          ░░░░░░░░  0% │
│  AI Assistant           (future)                   ░░░░░░░░  0% │
│                                                                 │
│  OVERALL COMPETITIVE READINESS:         ██████░░░░░░░░░░  ~30%  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

> [!IMPORTANT]
> **Bottom line:** You have excellent architecture and spec work. The domain models, engine designs, and layered architecture are genuinely well-designed. But the gap between "designed" and "shippable" is massive. None of your 4 claimed best-in-class differentiators (Calibration, Assignment, Compliance, GPS) are production-ready. Your India-specific moats (WhatsApp, Telugu, Tally) have zero code. You need to shift from planning/specifying to **shipping working features** urgently.
