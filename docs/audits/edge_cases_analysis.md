# 🔍 MMS — Edge Cases, Design Challenges & Missing Features

> **Snapshot from May 2026.** Kept for reference; it does not describe the current status. For that, see [FEATURES.md](../../FEATURES.md) and the open issues.

> **Purpose:** Stress-test the spec before writing code. Every issue below is something that will break in production if we don't address it now.

---

# CATEGORY 1: MISSING DOMAIN CONCEPTS

---

## 1.1 🔴 Asset Transfer Between Sites — NOT IN SPEC

**Problem:** When an asset moves between sites (forklift moved from Factory A to Factory B, or vehicle assigned to a different depot), we have NO tracking mechanism. The spec just has `site_id` on Asset — a direct update loses transfer history.

**Real-world scenario:** A rented compressor is moved from the Dhaka plant to the Chittagong plant. Maintenance history must follow the asset, but the supervisor at Chittagong needs to see "this compressor arrived on May 1, was previously serviced at Dhaka."

**Proposed solution — ASSET_TRANSFER_LOG:**
```
- id
- tenant_id
- asset_id
- from_site_id
- to_site_id
- transferred_by (user_id)
- transferred_at
- reason
- status (initiated / in_transit / received / cancelled)
- received_by (user_id, nullable)
- received_at (nullable)
- notes
```

**Rules:**
- Asset `site_id` updates ONLY when transfer status = `received`
- In-transit assets cannot have new work orders created against them
- Full audit trail preserved
- Transfer creates an event for notifications

---

## 1.2 🔴 Downtime Tracking — NOT IN SPEC

**Problem:** We track work orders but NOT asset downtime. A factory manager needs to know: "How many hours was Machine X down this month?" This drives MTBF/MTTR metrics and OEE calculations.

**Real-world scenario:** An ATM goes down at 2 AM. The work order is created at 8 AM, assigned at 9 AM, fixed at 11 AM. The "downtime" is 9 hours, but our system would only show 2-hour MTTR. The actual business impact was 9 hours of lost service.

**Proposed solution — DOWNTIME_RECORD:**
```
- id
- tenant_id
- asset_id
- work_order_id (nullable — downtime may be detected before WO is created)
- started_at (when asset actually went down)
- ended_at (when asset was restored to service)
- duration_minutes (calculated)
- cause_category (breakdown / planned_maintenance / waiting_for_parts / external / unknown)
- reported_by
- reported_at
- impact_description
```

**Metrics this enables:**
- MTBF (Mean Time Between Failures) = total_operating_hours / number_of_failures
- MTTR (Mean Time To Repair) = total_repair_time / number_of_repairs
- Availability % = (total_time - downtime) / total_time × 100
- OEE (Overall Equipment Effectiveness) — for manufacturing

---

## 1.3 🔴 Warranty & AMC Contract Management — PARTIALLY MISSING

**Problem:** We have `warranty_expiry` on Asset and `ownership = amc` but NO actual contract tracking. When a technician starts fixing a machine, they need to know: "Is this covered under warranty? Is there an AMC? Who's the vendor to call?"

**Real-world scenario:** A rented CNC machine breaks down. The technician fixes it in-house, but the vendor was supposed to fix it under AMC — the company just wasted labor hours AND may have voided the warranty.

**Proposed solution — SERVICE_CONTRACT:**
```
- id
- tenant_id
- asset_id (nullable — can be per-asset or per-category)
- asset_category_id (nullable — covers all assets of a category)
- contract_type (warranty / amc / extended_warranty / insurance / rental_service)
- vendor_id
- contract_number
- start_date
- end_date
- coverage_type (full / parts_only / labor_only / parts_and_labor)
- response_sla_minutes (vendor's committed response time)
- resolution_sla_minutes (vendor's committed resolution time)
- cost_per_period
- cost_period (monthly / quarterly / annually)
- auto_renew (boolean)
- terms_document_url
- is_active (boolean)
```

**Rules:**
- When creating a work order for an asset, system checks active contracts
- If asset is under warranty/AMC → show warning: "This asset is covered under [contract]. Consider contacting vendor [name]."
- Track vendor SLA performance against their contractual commitments

---

## 1.4 🟠 Vendor Management — NOT IN SPEC

**Problem:** We reference vendors in ownership and contracts but have no `VENDOR` entity. For field service (ATM, vending), third-party vendors often do the actual repair work.

**Proposed solution — VENDOR:**
```
- id
- tenant_id
- name
- contact_name
- contact_phone
- contact_email
- address
- specializations (JSON — e.g., ["electrical", "hvac", "atm"])
- is_internal (boolean — false for third-party)
- rating (calculated from performance)
- is_active
```

---

## 1.5 🟠 Recurring / Auto-Generated Work Orders — EDGE CASES

**Problem:** Our `MAINTENANCE_SCHEDULE` auto-creates work orders when `next_due_date` is reached. But what happens when:
- The previous PM work order is still open (not completed)?
- The asset is currently down for a different repair?
- The asset was transferred to another site during the interval?
- A holiday falls on the due date?

**Rules we need to define:**
1. If previous PM WO is still `in_progress` → DO NOT create a new one. Log a warning instead.
2. If asset status = `maintenance` or `disposed` → skip, reschedule
3. If asset was transferred → PM responsibility transfers to new site's pool
4. Due date on a holiday → configurable (skip to next business day OR create anyway)
5. If auto-created WO is not started within X days → auto-escalate to supervisor

---

# CATEGORY 2: SLA ENGINE GAPS

---

## 2.1 🔴 Business Hours SLA — NOT IN SPEC

**Problem:** Our SLA is currently "X minutes" from assignment. But most companies don't operate 24/7. A work order created at 5 PM Friday with a 4-hour SLA should NOT breach at 9 PM Friday — it should breach at 1 PM Monday (next business day).

**Proposed solution — BUSINESS_CALENDAR:**
```
- id
- tenant_id
- name (e.g., "Factory Shift", "24/7 Field Service", "Office Hours")
- timezone
- work_days (JSON — e.g., [1,2,3,4,5] for Mon-Fri)
- work_start_time (e.g., "09:00")
- work_end_time (e.g., "17:00")
- is_24x7 (boolean — overrides work hours)
```

**HOLIDAY:**
```
- id
- tenant_id
- calendar_id
- date
- name
- is_half_day (boolean)
```

**Changes to SLA_POLICY:**
- Add `calendar_id` — links to business calendar for SLA time calculation
- SLA engine must count ONLY business hours, skip holidays

---

## 2.2 🔴 SLA Pause/Resume on Task Pause — NOT IN SPEC

**Problem:** When a task is paused (waiting for parts, preempted, worker on break), the SLA clock should pause too. Currently our spec doesn't define this behavior.

**Rules:**
- Task status → `paused` → SLA clock pauses. Record pause timestamp.
- Task status → `in_progress` (resumed) → SLA clock resumes. Accumulate pause duration.
- SLA remaining = original SLA - (active working time) — excludes all pause durations
- Pause reason must be logged (waiting_for_parts / preempted / worker_break / external_dependency / other)

**Fields to add to WO_TASK:**
```
- total_pause_duration_minutes
- pause_count
- current_pause_started_at (nullable)
- sla_remaining_minutes (recalculated on resume)
```

---

## 2.3 🟠 Timezone-Aware Operations — UNDERSPECIFIED

**Problem:** A telecom company operating across multiple timezones (e.g., India has one timezone, but a US operation spans 4). Field workers are in different timezones from the supervisor. SLA must be timezone-aware.

**Rules:**
- All timestamps stored in UTC
- Display in user's timezone (from IAM locale)
- SLA calculation uses the Site's timezone (where the work happens), not the user's
- Business calendar is per-timezone

---

# CATEGORY 3: CONCURRENCY & OFFLINE CHALLENGES

---

## 3.1 🔴 Double Assignment Race Condition

**Problem:** Two dispatchers simultaneously assign the same worker to two different work orders. Or two workers both tap "Accept" on the same work order at the same moment.

**Current mitigation:** Optimistic locking on `version` column. But this only prevents data corruption — it doesn't prevent UX frustration.

**Additional rules needed:**
- Assignment engine must CHECK worker's current load AT assignment time (not cached)
- Use database-level locking (SELECT FOR UPDATE) when assigning
- If worker already has max concurrent tasks → reject assignment with clear error
- If work order is already assigned → second dispatcher sees "Already assigned to [name]"

---

## 3.2 🔴 Offline Conflict Resolution Strategy — UNDERSPECIFIED

**Problem:** Our spec mentions `EDGE_EVENT` with version-based conflict resolution, but doesn't define the actual resolution strategy.

**Real-world scenarios:**
1. Field worker completes a task offline. Supervisor reassigns the task while worker is offline. Worker comes online — whose state wins?
2. Two field workers claim the same emergency work order while both offline.
3. Worker records odometer reading offline, but another worker already updated it at the depot.

**Proposed resolution rules:**
| Conflict Type | Resolution | Rationale |
|---|---|---|
| Task completion vs reassignment | Completion wins | Work was already done |
| Double work order claim | First-synced wins, second gets notified | Prevent duplicate work |
| Odometer/measurement conflict | Latest timestamp wins | Most recent reading is most accurate |
| Status forward vs backward | Forward wins (completed > in_progress > assigned) | Can't un-complete work |
| Photo/evidence upload | Merge (keep both) | Never discard evidence |

**Fields to add to EDGE_EVENT:**
```
- conflict_type (nullable)
- conflict_resolved_by (auto / manual)
- conflict_resolution (accepted / rejected / merged)
- conflicting_event_id (nullable)
```

---

## 3.3 🟠 GPS Reliability in Field Service

**Problem:** GPS is unreliable indoors, in basements (ATMs), in dense urban areas. Battery-saving modes reduce GPS accuracy. What happens when:
- Geofence verification fails because GPS accuracy is >100m?
- Worker's phone dies mid-route?
- Worker reports arrival but GPS shows they're 2km away?

**Rules:**
- Geofence check must consider `accuracy_meters` from WorkerLocation
- If accuracy > geofence_radius → flag as "unverified" instead of "failed"
- If no GPS signal for >30 min during active work order → send alert to supervisor
- Manual override: supervisor can mark arrival as "verified" with reason
- Battery level tracking: if <15% → alert dispatcher for contingency

---

# CATEGORY 4: ARCHITECTURAL & DATA DESIGN RISKS

---

## 4.1 🔴 Extension Profile Query Performance

**Problem:** Universal Asset table + extension profiles means JOIN-heavy queries. When listing 10,000 assets with their vehicle/machine profiles, this becomes N+1 or expensive JOIN queries.

**Mitigation strategies:**
1. **Eager load only the relevant profile** — the query knows the `asset_type`, so it only JOINs the matching profile table
2. **Denormalize key display fields** — keep `display_subtitle` on Asset (e.g., "Toyota Hilux • ABC-1234" or "CNC Machine • 15kW") computed on write, not on read
3. **Materialized views** — for dashboard queries that need cross-type aggregation
4. **Index strategy** — composite index on `(tenant_id, asset_type, status)` for filtered listing

---

## 4.2 🟠 Tenant Data Migration & Onboarding

**Problem:** When a new customer signs up, they have 5,000 existing assets in spreadsheets. Data migration quality is the #1 reason CMMS implementations fail (40-80% failure rate per industry data).

**Proposed solution:**
- Provide CSV/Excel import templates per asset type (machine, vehicle, etc.)
- Validation engine that checks: required fields, duplicate serial numbers, valid categories, valid site references
- Preview mode: "Here's what will be imported. 47 errors found. Fix before proceeding."
- Rollback capability: if import fails mid-way, undo all changes
- Import is an audit-logged event

---

## 4.3 🟠 Soft Delete vs Hard Delete

**Problem:** In a compliance-first system, can we ever DELETE data? Disposed assets, completed work orders, old calibration records — auditors need to see them.

**Rules:**
- **NEVER hard-delete** any data in core domain tables (Asset, WorkOrder, WoTask, AuditLog, CalibrationRecord)
- Use `is_deleted` / `deleted_at` soft delete
- Disposed/decommissioned assets become read-only but remain queryable
- Completed work orders are archived but never deleted
- Data retention policy configurable per tenant (e.g., keep audit logs for 7 years per GMP)
- Purge (actual deletion) only via admin ops tooling with audit trail

---

## 4.4 🟠 Rate Limiting for Multi-Tenant Fairness

**Problem:** One tenant with 50,000 assets running heavy reports can starve other tenants' API requests. Standard per-user rate limiting isn't enough.

**Rules (from our SECURITY.md but needs spec-level detail):**
- Per-tenant rate limits (configurable per subscription tier)
- Heavy operations (reports, bulk import, export) are async with job queue
- API responses include `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers
- Tenant tier-based quotas: `basic: 100 req/min`, `professional: 500 req/min`, `enterprise: 2000 req/min`

---

# CATEGORY 5: UX & ADOPTION RISKS

---

## 5.1 🟡 "3-Click Work Order" Promise

**Problem:** We claim 3-click work order creation vs Maximo's 15 clicks. We need to actually design this.

**Proposed flow:**
1. **Click 1:** Scan QR / select asset from list
2. **Click 2:** Select work order type (breakdown/preventive/etc.) + priority auto-suggested from asset criticality
3. **Click 3:** Confirm → system auto-assigns based on pool/skill/load/proximity

**What the system does automatically:**
- Populates asset details, site, location
- Checks warranty/AMC status → shows warning if covered
- Selects checklist template based on category + type
- Generates tasks from template
- Assigns using AssignmentEngine
- Sets SLA based on SlaPolicy
- Notifies assigned worker

---

## 5.2 🟡 Mobile-First Doesn't Mean Desktop-Last

**Problem:** Many CMMS apps over-optimize for mobile and make the desktop dashboard painful. Supervisors and dispatchers live on desktop ALL DAY.

**Rules:**
- Dashboard, reports, configuration, bulk operations → desktop-first
- Task execution, QR scan, GPS, photo capture → mobile-first
- Both must be responsive but optimized for their primary context

---

# SUMMARY: What Needs to Be Added to Spec

| # | Item | Priority | Category |
|---|---|---|---|
| 1 | ASSET_TRANSFER_LOG | 🔴 P0 | Missing domain |
| 2 | DOWNTIME_RECORD | 🔴 P0 | Missing domain |
| 3 | SERVICE_CONTRACT (warranty/AMC) | 🔴 P0 | Missing domain |
| 4 | VENDOR | 🟠 P1 | Missing domain |
| 5 | PM auto-create edge case rules | 🟠 P1 | Missing domain |
| 6 | BUSINESS_CALENDAR + HOLIDAY | 🔴 P0 | SLA gaps |
| 7 | SLA pause/resume tracking | 🔴 P0 | SLA gaps |
| 8 | Timezone-aware operations | 🟠 P1 | SLA gaps |
| 9 | Double assignment prevention | 🔴 P0 | Concurrency |
| 10 | Offline conflict resolution rules | 🔴 P0 | Offline |
| 11 | GPS reliability handling | 🟠 P1 | Field service |
| 12 | Extension profile query performance | 🟠 P1 | Architecture |
| 13 | Tenant data migration/import | 🟠 P1 | Onboarding |
| 14 | Soft delete policy | 🔴 P0 | Compliance |
| 15 | Rate limiting per tenant tier | 🟠 P1 | Architecture |
