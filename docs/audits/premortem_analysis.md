# AIAgentechX MMS — Premortem Analysis

> **Snapshot from May 2026.** Kept for reference; it does not describe the current status. For that, see [FEATURES.md](../../FEATURES.md) and the open issues.

> **Framework:** MBB-style Premortem  
> **Premise:** It is December 2027. MMS launched 18 months ago and has **failed**. We work backwards from each failure mode to identify the root cause and the preventive feature that would have saved us.

---

## Failure Mode 1: 🪦 "Nobody Stuck Around" — Churn & Low Adoption

**What happened:** Customers signed up, tried MMS for 2 weeks, and left. Technicians found it confusing. Supervisors couldn't see value within the trial period. 60% churn in the first 90 days.

**Root causes:**
- No guided onboarding — users dropped into an empty dashboard
- No sample data to show how the product works
- No in-app help or contextual guidance
- Time-to-value was >2 weeks (too long to configure assets, templates, workflows)
- No usage analytics to identify where users dropped off

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-1 | **Guided Onboarding Wizard** | Step-by-step setup flow on first login: create first site → add first asset → create first work order → assign first task. Progress bar shows completion. Skip option for experienced users |
| PM-2 | **Sample Data Seeding** | One-click demo data population per tenant: 5 sample assets, 3 work orders, 2 PM schedules, checklist templates. Clearly marked as "[SAMPLE]" — deletable in bulk |
| PM-3 | **In-App Help & Contextual Tooltips** | "?" icon on every major UI section linking to help articles. First-time-use tooltips for key features (e.g., "Click here to create your first work order"). Dismissible, stored per user |
| PM-4 | **Product Analytics & Usage Tracking** | Track feature adoption per tenant: pages visited, features used, time spent. Identify "aha moment" (first completed work order) and optimize path to it. Use PostHog/Mixpanel behind abstraction |
| PM-5 | **Health Score Dashboard (Internal)** | Internal admin dashboard showing per-tenant engagement: active users, WOs created, PM compliance, days since last login. Alerts when a tenant shows churn signals (no login for 7 days) |

---

## Failure Mode 2: 🪦 "We Couldn't Get Their Data In" — Migration Failure

**What happened:** Enterprise prospects loved the demo but couldn't migrate from their current CMMS (UpKeep, MaintainX, Excel, SAP PM). Migration took 3 months, data was incomplete, they cancelled.

**Root causes:**
- No standardized import templates
- No bulk data import API
- No data validation with previews before committing
- No mapping between competitor schemas and MMS schemas

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-6 | **Bulk Data Import Engine** | Upload CSV/Excel files for: assets, work orders, parts, vendors, workers, PM schedules. Validate before import, show errors/warnings, allow partial import. Undo/rollback within 24 hours |
| PM-7 | **Competitor Migration Templates** | Pre-built CSV templates matching MaintainX and UpKeep export formats. Auto-map their fields to MMS fields. Include migration guide documentation |
| PM-8 | **Import Preview & Validation** | After upload, show a preview table with row-level validation status (✅ valid, ⚠️ warning, ❌ error). User reviews and confirms before data is committed. Duplicate detection against existing records |

---

## Failure Mode 3: 🪦 "It Crashed Under Load" — Performance Degradation

**What happened:** First enterprise customer had 15,000 assets and 200 concurrent users. Dashboard took 30 seconds to load. Work order list timed out. They escalated and churned.

**Root causes:**
- No load testing before enterprise deals
- No caching layer for read-heavy endpoints
- No database query optimization for large datasets
- No connection pool tuning for concurrent users
- No CDN for static assets

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-9 | **Redis Caching Layer** | Cache frequently-read data: dashboard metrics (TTL: 30s), asset lists (TTL: 60s), tenant config (TTL: 5min). Cache invalidation on write. Implementation: `libs/cache` library behind interface |
| PM-10 | **Database Query Optimization** | Materialized views for dashboard KPIs (MTTR, PM compliance, open WO count). Composite indexes on `(tenant_id, status)`, `(tenant_id, asset_id)`. EXPLAIN ANALYZE on all list queries |
| PM-11 | **Load Testing Suite** | K6 or Artillery scripts simulating: 200 concurrent users, 15K assets, 5K open work orders, 100 WO creates/minute. Run before every release. Fail CI if p99 > 2 seconds |
| PM-12 | **Rate Limiting & Backpressure** | Per-tenant rate limiting (already spec'd in API_SPEC). Add request queuing for burst traffic. Return 429 with `Retry-After` header. Dashboard shows current API usage |

---

## Failure Mode 4: 🪦 "Tenant B Saw Tenant A's Data" — Security Breach

**What happened:** A query bug in the reporting module returned cross-tenant data. Customer discovered it, reported to their compliance team. We lost the contract and faced legal action.

**Root causes:**
- A developer forgot `WHERE tenant_id =` on one query
- No automated test for tenant isolation
- No database-level safety net (no RLS)
- No security audit before launch

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-13 | **Tenant Isolation Test Suite** | Automated tests that seed data for `tenant_A` and `tenant_B`, then verify every repository method ONLY returns data for the requested tenant. Run on every PR. Fail CI on violation |
| PM-14 | **PostgreSQL Row-Level Security (RLS)** | Enable RLS policies on all tables as a database-level safety net. Even if application code forgets the filter, Postgres blocks cross-tenant reads |
| PM-15 | **Security Penetration Testing** | Quarterly pen-test schedule. Automated OWASP ZAP scans in CI. Tenant isolation specifically tested by security team before enterprise launches |
| PM-16 | **Audit Log Anomaly Alerts** | Monitor audit logs for anomalies: user accessing >1 tenant's data, unusual query patterns, bulk data exports. Alert security team in real-time |

---

## Failure Mode 5: 🪦 "The Integration Broke and Nobody Knew" — Silent Integration Failure

**What happened:** SAP connector failed silently for 2 weeks. Work orders weren't syncing. Maintenance costs weren't flowing to ERP. CFO discovered the gap during quarterly close.

**Root causes:**
- No health monitoring per connector
- No alerting on integration failures
- Retry logic existed but no escalation after max retries
- No integration dashboard for supervisors to monitor

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-17 | **Integration Health Dashboard** | Real-time status page showing each active connector: last successful sync, failure count, retry status, latency. Green/yellow/red health indicators |
| PM-18 | **Dead Letter Queue (DLQ) with Alerts** | After max retries, failed events move to a DLQ. Alert admin via notification system. DLQ viewer in admin dashboard with manual retry button |
| PM-19 | **Heartbeat Monitoring** | Each active connector sends a heartbeat every 5 minutes. If heartbeat missed for 15 minutes → alert. If missed for 1 hour → auto-disable connector and notify admin |
| PM-20 | **Integration SLA Tracking** | Track per-connector metrics: uptime %, avg latency, failure rate, events processed/hour. Show in reporting module. Alert when SLA thresholds breach |

---

## Failure Mode 6: 🪦 "Field Workers Lost Their Data" — Offline Sync Corruption

**What happened:** Technicians completed 20 tasks offline in a warehouse. When they reconnected, sync failed. Tasks showed as "in progress" instead of "completed". Technicians had to redo all inspections.

**Root causes:**
- Offline sync conflict resolution not thoroughly tested
- No local backup of completed data
- No sync status indicator showing pending items
- No manual retry option for failed syncs

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-21 | **Sync Status Dashboard (Mobile)** | Persistent indicator in mobile app header: "✅ Synced" / "🔄 3 pending" / "❌ 2 failed". Tap to see detail. Manual retry per failed item |
| PM-22 | **Local Data Backup** | Before syncing, create a local snapshot of completed work. If sync fails, data is preserved. User can export as PDF/CSV from device as evidence |
| PM-23 | **Sync Conflict Resolution Tests** | Comprehensive test suite for all conflict scenarios: same task completed by 2 users offline, task reassigned while offline, WO approved while tech was offline. Test every merge strategy |
| PM-24 | **Photo Evidence Preservation** | Photos taken during offline inspections are saved to device storage with metadata (task ID, asset ID, timestamp). Even if sync fails, photos are preserved and can be manually uploaded later |

---

## Failure Mode 7: 🪦 "We Had No Idea What Broke" — Observability Gap

**What happened:** Production outage lasted 4 hours. Team couldn't identify root cause. Logs were unstructured, no distributed tracing, no error aggregation. Post-mortem revealed 3 simultaneous issues that cascaded.

**Root causes:**
- Console.log everywhere, no structured logging
- No centralized log aggregation
- No APM / distributed tracing
- No alerting on error rate spikes
- No runbook for common failure scenarios

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-25 | **Centralized Log Aggregation** | Ship structured JSON logs to ELK/Loki/CloudWatch. Searchable by `requestId`, `tenantId`, `userId`, `errorCode`. Retention: 90 days hot, 1 year cold |
| PM-26 | **APM & Distributed Tracing** | Integrate OpenTelemetry for request tracing across API → database → event bus → external systems. Trace waterfall view for debugging slow requests |
| PM-27 | **Error Rate Alerting** | Alert when: 5xx error rate > 1% for 5 minutes, p99 latency > 5 seconds, database connection pool exhausted, event bus consumer lag > 1000 messages |
| PM-28 | **Incident Runbooks** | Document runbooks for: database failover, event bus lag, integration connector failure, cache invalidation, tenant data corruption. Link from alert notifications |

---

## Failure Mode 8: 🪦 "New Devs Broke Everything" — Architecture Decay

**What happened:** Hired 3 new engineers. Within 2 months, TypeORM entities leaked into domain code, business logic appeared in controllers, tenant filtering was missing in new repositories. Technical debt exploded.

**Root causes:**
- Rule files exist but aren't enforced automatically
- No CI checks for architecture boundary violations
- No automated dependency direction checks
- Code review didn't catch violations

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-29 | **Architecture Lint Rules (CI)** | Custom ESLint rules or `dependency-cruiser` config that fails CI if: `libs/domain` imports from `libs/database`, `libs/workflow` imports from `@nestjs/*`, `libs/assignment` imports from `typeorm`. Run on every PR |
| PM-30 | **Tenant Filter Lint Rule** | Custom ESLint rule that warns if a repository method in `libs/database` creates a `findOne`/`find` query without a `tenantId` condition. Enforce in CI |
| PM-31 | **Architecture Decision Records (ADRs)** | Document every significant architectural decision (why we chose X over Y) in an `docs/adr/` directory. New engineers read ADRs to understand context before changing patterns |

---

## Failure Mode 9: 🪦 "Downtime Killed Our Reputation" — No Disaster Recovery

**What happened:** Database corruption during a migration. No recent backup. 6 hours of data lost. 3 tenants affected. Trust destroyed.

**Root causes:**
- No automated backup strategy
- No backup verification (backups existed but were corrupted)
- No disaster recovery plan
- No blue-green deployment for migrations

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-32 | **Automated Database Backups** | Automated daily backups with point-in-time recovery (PITR). Retention: 30 days. Cross-region replication for enterprise tier. Monthly backup restoration test |
| PM-33 | **Blue-Green Deployments** | Zero-downtime deployments via blue-green strategy. Migrations run on green, traffic switches only after validation. Instant rollback to blue on failure |
| PM-34 | **Disaster Recovery Plan** | Documented DR plan with RPO (Recovery Point Objective) < 1 hour, RTO (Recovery Time Objective) < 4 hours. Quarterly DR drill. Runbook for database failover |

---

## Failure Mode 10: 🪦 "We Built Everything, Shipped Nothing" — Feature Bloat

**What happened:** Spent 12 months building every feature in FEATURES.md. None reached production quality. Competitors shipped 4 updates in the same period. First customer couldn't use the product because work orders didn't persist end-to-end.

**Root causes:**
- No prioritization — built features in parallel instead of sequentially
- No "MVP definition" — every feature was scoped as enterprise-grade
- No release cadence — waited for "everything done" instead of incremental releases
- No customer feedback loop during development

**Preventive features:**
| # | Feature | Description |
|---|---|---|
| PM-35 | **MVP Feature Gates** | Define "MVP-complete" vs "enterprise-complete" for every feature. Ship MVP first (e.g., work orders without AI drafting), iterate based on feedback. Feature flags to progressively enable capabilities |
| PM-36 | **Feature Flags System** | Runtime feature toggles per tenant. Enable beta features for early adopters. Disable buggy features without deployment. Implementation: `libs/feature-flags` library with in-memory + database providers |
| PM-37 | **Release Train Cadence** | Ship to production every 2 weeks, no exceptions. If a feature isn't complete, it ships behind a feature flag. No "big bang" releases |
| PM-38 | **Customer Feedback Loop** | In-app feedback widget (NPS score + free-text). Post-task completion micro-survey: "Was this task easy to complete? 1-5". Aggregate feedback per feature in admin dashboard |

---

## Risk Severity Matrix

| # | Failure Mode | Probability | Impact | Risk Level | Phase to Address |
|---|---|---|---|---|---|
| FM-10 | Feature bloat / never shipping | 🔴 Very High | 🔴 Fatal | **CRITICAL** | Phase 1 |
| FM-1 | Churn / low adoption | 🔴 High | 🔴 High | **CRITICAL** | Phase 1 |
| FM-3 | Performance under load | 🟠 High | 🔴 High | **HIGH** | Phase 2 |
| FM-4 | Tenant data breach | 🟡 Medium | 🔴 Fatal | **HIGH** | Phase 1 |
| FM-6 | Offline sync corruption | 🟠 High | 🟠 High | **HIGH** | Phase 2 |
| FM-2 | Migration failure | 🟠 High | 🟠 High | **HIGH** | Phase 2 |
| FM-8 | Architecture decay | 🟠 High | 🟡 Medium | **MEDIUM** | Phase 1 |
| FM-5 | Silent integration failure | 🟡 Medium | 🟠 High | **MEDIUM** | Phase 3 |
| FM-7 | Observability gap | 🟡 Medium | 🟠 High | **MEDIUM** | Phase 2 |
| FM-9 | No disaster recovery | 🟢 Low | 🔴 Fatal | **MEDIUM** | Phase 3 |

---

## Summary: 38 Preventive Features Identified

These features are NOT nice-to-haves — they are **insurance against the most likely failure modes.** The risk matrix above shows which to build first.
