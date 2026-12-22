# 🏭 MMS – Multi-Industry Maintenance & Workforce Orchestration Platform

**Company:** AIAgentechX | **Product:** AIOpsXpert | **This document covers:** MMS, the maintenance module of AIOpsXpert

> **What this document is.** The product and domain reference for the maintenance module (MMS): the vision, the entities and the rules they follow. **It is not the plan and it is not a status report.**
>
> * **What to build next:** the open GitHub issues, in the layered order set by [ADR-0055](../architecture/decisions/ADR-0055-delivery-discipline-architectural-freeze.md). A new idea goes to [`feature_graveyard.md`](../../feature_graveyard.md) first.
> * **What is built:** [`FEATURES.md`](../../FEATURES.md).
> * **Who wins a disagreement:** an ADR, `AGENTS.md` or the code. Where this document differs from them, correct it; where the original design is kept as vision, add an "In the code today" note beside it.
> * **Coverage:** this is the full multi-industry vision. Parts of it are built and parts are not, and nothing here is a commitment to build it. The platform has also grown beyond maintenance (warehouse, sourcing, dispatch, regulated process workflows: ADR-0001 and ADR-0037 to ADR-0054); those are described in their ADRs, not here.

---

# 🧠 PRODUCT VISION

MMS is a **multi-industry, real-time asset maintenance, field service, and workforce orchestration platform** built by AIAgentechX.

It serves both **inhouse** (factory floor, hotel, hospital) and **field/outhouse** (ATM, vending, towers, broadband) operations across:

| Deployment | Industries |
|---|---|
| **Inhouse** | Manufacturing (machine maintenance), Hospitality (facility assets), Healthcare (lab instruments) |
| **Field (Outhouse)** | Banking (ATM servicing + GPS), Vending/Retail (vending machines + GPS), Telecom (network towers + GPS), Utilities (broadband, substations + GPS) |
| **Fleet / Mobile** | Fleet/Vehicle maintenance (trucks, buses, delivery vans, company cars — odometer/GPS based) |

It enables:

* Asset lifecycle tracking — movable & non-movable, with or without calibration
* SLA-driven maintenance workflows — preventive, corrective, breakdown, field service
* Intelligent workforce assignment — load + SLA + proximity based
* GPS-enabled field service dispatch with geofencing
* Calibration management (ISO 17025 ready)
* Pluggable spare parts / third-party inventory integration
* Audit-ready compliance (GMP / GAMP 5 / 21 CFR Part 11 / ISO 55000)
* Real-time operational visibility
* Multi-tenant with centralized IAM (tenants, users, roles and branding from IAM; MMS business config in MMS, keyed by the IAM tenant_id)

---

# 🎯 CORE PRINCIPLES

* Asset ≠ SKU — every physical unit has identity, history, location
* Work Order = Operation Container
* Templates ≠ Runtime
* Everything is event-driven (append-only logs)
* Assignment is load + SLA + proximity based
* Compliance-first architecture
* Industry-agnostic core, industry-specific configuration
* Inhouse and field service are first-class citizens
* Pluggable adapters for inventory, routing, and external systems
* MMS business config is self-managed (keyed by IAM tenant_id)

---

# 📱 FRONTEND TECHNOLOGY & RESPONSIVENESS

---

## Technology Stack

| Platform | Technology | Purpose |
|---|---|---|
| **Web App** | Next.js (React) | Supervisor dashboard, reports, configuration, admin, bulk operations |
| **Mobile App** | React Native (its own repository, `aiopsxpert-mobile`) | Field worker task execution, QR/NFC scan, GPS tracking, offline mode |
| **API** | NestJS (Node.js) | Backend REST API consumed by both web and mobile |

## Responsive Design — MANDATORY

### Web App (Next.js)

* **Desktop-first design** — supervisors, dispatchers, and admins live on desktop ALL DAY
* Must be fully responsive down to tablet (1024px) for field supervisors using iPads
* SSR (Server-Side Rendering) for dashboard pages — fast initial load, SEO for public pages
* Lazy loading for heavy components (reports, charts, asset lists)
* Virtual scrolling for large data sets (10,000+ assets, work order history)
* Skeleton loading states — never show blank screens
* Target: First Contentful Paint < 1.5s, Time to Interactive < 3s
* Dark mode support (configurable per user)
* Accessibility: WCAG 2.1 AA compliance

### Mobile App (React Native)

* **Offline-first architecture** — must work in basements (ATMs), remote towers, poor-connectivity zones
* Local SQLite/WatermelonDB for offline data persistence
* Background sync when connectivity restored (EDGE_EVENT queue)
* Touch-optimized UI: minimum tap targets 44x44pt, large fonts for field workers wearing gloves
* GPS tracking with battery optimization (significant location changes, not continuous polling)
* Camera integration for photo evidence, QR/NFC scanning
* Push notifications via Firebase/APNs
* Target: App startup < 2s, offline task completion < 500ms
* Platform-specific UX: follow iOS HIG and Material Design 3 guidelines respectively

### UX Ownership by Platform

| Feature | Primary Platform | Responsive Support |
|---|---|---|
| Dashboard, KPIs, charts | Web (desktop) | ✅ Tablet responsive |
| Reports, analytics, export | Web (desktop) | ✅ Tablet responsive |
| Configuration, admin settings | Web (desktop) | ❌ Desktop only |
| Bulk import, data migration | Web (desktop) | ❌ Desktop only |
| Task execution, checklists | Mobile (React Native) | ❌ Mobile only |
| QR/NFC scan, photo capture | Mobile (React Native) | ❌ Mobile only |
| GPS tracking, geofence verify | Mobile (React Native) | ❌ Mobile only |
| Work order creation | Both | ✅ Full responsive |
| Notifications | Both | ✅ Push (mobile) + in-app (web) |
| Asset lookup, history | Both | ✅ Full responsive |

### Performance Budgets

| Metric | Web Target | Mobile Target |
|---|---|---|
| First Contentful Paint | < 1.5s | < 2s (app launch) |
| Time to Interactive | < 3s | < 2.5s |
| Largest Contentful Paint | < 2.5s | N/A |
| API Response (p95) | < 500ms | < 500ms |
| Offline Task Complete | N/A | < 500ms |
| Bundle Size (JS) | < 300KB gzipped | < 15MB APK |

---

# 🏢 TENANT CONFIGURATION

## What Comes from Centralized IAM

Tenant onboarding, user management, and access control happen in the **centralized IAM system**. MMS receives this via JWT claims:

* tenant_id
* tenant_name
* user_id, role, permissions
* menu_permissions (which MMS features/pages the tenant has access to)
* theme (primary_color, secondary_color, logo_url)
* locale / timezone

👉 MMS does NOT manage users, roles, permissions, or branding. These come from IAM.

## What MMS Manages Itself (keyed by IAM tenant_id)

MMS stores its own **business configuration** per tenant, using the IAM `tenant_id` as the key:

### TENANT_CONFIG (MMS-MANAGED)

* id
* iam_tenant_id (foreign key to IAM)
* industry_type (manufacturing / hospitality / healthcare / banking / vending / telecom / utilities / fleet / general)
* deployment_mode (inhouse / field / hybrid)
* features_enabled (JSON — calibration, gps, geofencing, spare_parts, preventive_maintenance)
* default_asset_mobility (fixed / movable / portable)
* requires_calibration (boolean)
* requires_gps (boolean)
* compliance_frameworks (JSON — GMP, ISO 17025, ISO 55000, etc.)

👉 This is configured within MMS by the admin when setting up the tenant's MMS workspace. MMS is self-sufficient — it does NOT depend on IAM for business logic configuration.

---

# 🏗️ CORE DOMAIN MODEL

---

## 🏭 ASSET SYSTEM

---

### ASSET_CATEGORY

* id
* tenant_id
* name
* industry_type (manufacturing / hospitality / healthcare / banking / vending / telecom / utilities / fleet / general)
* criticality_default (low / medium / high / critical)
* default_mobility (fixed / movable / portable)
* default_deployment (inhouse / field)
* requires_calibration_by_default (boolean)
* requires_gps_by_default (boolean)

---

### SITE (PHYSICAL LOCATION)

* id
* tenant_id
* name
* address
* latitude
* longitude
* site_type (factory / office / hotel / hospital / field / remote / retail / garage / depot)
* geofence_radius_meters
* access_instructions
* operating_hours (JSON)
* contact_name
* contact_phone

👉 Replaces the old `location_id` concept. Every asset and field work order references a Site.

---

### ASSET (UNIVERSAL — the single tracking entity for ALL asset types)

> **Design Principle:** Asset is the ONE universal entity. Machines, vehicles, ATMs, chairs, towers, elevators — ALL are Assets. Industry-specific properties go into **extension profile tables** (VEHICLE_PROFILE, MACHINE_PROFILE, etc.), never on Asset itself. This lets a single tenant track factory machines AND delivery trucks in one system.

* id
* tenant_id
* name
* category_id (FK → ASSET_CATEGORY — determines what "type" of asset this is)
* asset_type (machine / vehicle / equipment / facility / infrastructure / instrument / furniture / general) — determines which extension profile to use
* serial_number (unique per tenant)
* site_id (FK → SITE — the owning site; see the note below)
* active_site_id (FK → SITE — where the asset works now; not yet built, issue #116)
* asset_location_id (where the asset stands within its active site; not yet built, issue #116)
* parent_asset_id (nullable — for hierarchy: tower → antenna → amplifier, vehicle → engine → battery)
* status (grn / active / maintenance / disposed / decommissioned)
* mobility (fixed / movable / portable)
* deployment (inhouse / field)
* ownership (owned / rented / leased / franchised / amc)
* ownership_vendor (nullable — vendor/lessor/franchisor name)
* ownership_contract_ref (nullable — contract/agreement number)
* ownership_start_date (nullable)
* ownership_end_date (nullable — lease/rental expiry)
* ownership_cost_per_month (nullable — for rented/leased)
* grn_reference_id
* commissioning_date
* installation_date
* manufacturer
* model
* warranty_expiry
* requires_calibration (boolean)
* calibration_status (not_applicable / due / overdue / calibrated)
* next_calibration_date
* gps_enabled (boolean)
* latitude (nullable — for field/fleet assets)
* longitude (nullable — for field/fleet assets)
* qr_code
* nfc_tag
* custom_attributes (JSON — catch-all for edge cases only, prefer extension profiles)

👉 **Owning site and active site (owner decision, issue #116, not yet built):** `site_id` is the **owning site**, the site that purchased or registered the asset. Each asset also gets an **active site**, where it physically works now. The two differ while a machine is borrowed by another site; a loan changes only the active site.

👉 **Asset location (issue #116, not yet built):** the place an asset physically stands within its active site, such as a production line, an area, a store or a utility room. Every asset is mapped to exactly one. Today an asset has only `site_id`.

👉 **NO industry-specific fields here.** No VIN, no odometer, no cash capacity, no RPM. Those go in extension profiles.

👉 **Ownership model** covers: company-owned machines, rented forklifts, leased ATMs, franchised vending machines, AMC-covered equipment. This eliminates the need for separate systems per ownership type.

---

### COMPONENT (SUB-ASSET)

* id
* tenant_id
* asset_id
* name
* type
* serial_number
* requires_calibration (boolean)

## 🔌 ASSET EXTENSION PROFILES

> **Pattern:** The Asset table is universal. Each `asset_type` can have an optional extension profile table with industry-specific properties. Only create the profile that matches the asset type. This is how one tenant can manage machines + vehicles + ATMs in a single system without schema bloat.
>
> ```text
> ASSET (universal core)
>   ├── VEHICLE_PROFILE  (asset_type = vehicle)
>   ├── MACHINE_PROFILE  (asset_type = machine)
>   ├── ATM_PROFILE       (asset_type = equipment, category = ATM) — future
>   ├── FACILITY_PROFILE  (asset_type = facility) — future
>   └── ... extensible for any new industry
> ```

---

### VEHICLE_PROFILE (asset_type = vehicle)

* id
* tenant_id
* asset_id (FK → Asset where asset_type = vehicle)
* vehicle_type (car / van / truck / bus / motorcycle / heavy_equipment)
* engine_type (petrol / diesel / electric / hybrid / cng)
* engine_capacity
* transmission (manual / automatic)
* seating_capacity
* gross_weight_kg
* registration_number
* registration_expiry
* insurance_provider
* insurance_policy_number
* insurance_expiry
* fitness_certificate_expiry
* pollution_certificate_expiry
* current_odometer
* odometer_unit (km / miles)
* last_service_odometer
* next_service_odometer
* assigned_driver_id (nullable — current assigned driver)
* home_depot_site_id (FK → Site — home garage/depot)

---

### MACHINE_PROFILE (asset_type = machine)

* id
* tenant_id
* asset_id (FK → Asset where asset_type = machine)
* machine_type (cnc / compressor / conveyor / pump / motor / generator / boiler / chiller / press / custom)
* power_rating_kw
* voltage
* operating_pressure
* max_rpm
* operating_temperature_range
* runtime_hours_total
* last_service_runtime_hours
* next_service_runtime_hours
* safety_class
* requires_lockout_tagout (boolean)

---

### ODOMETER_LOG (FLEET — mileage tracking history)

* id
* tenant_id
* asset_id
* recorded_by (user_id)
* recorded_at
* odometer_value
* odometer_unit (km / miles)
* source (manual / gps / obd)
* work_order_id (nullable — if recorded during a service)

👉 Used for odometer-based maintenance scheduling (e.g., service every 10,000 km).

---

### FUEL_LOG (FLEET — optional)

* id
* tenant_id
* asset_id
* filled_by (user_id)
* filled_at
* quantity_liters
* fuel_type
* cost
* odometer_at_fill
* station_name
* receipt_url

---

### RUNTIME_LOG (MACHINES — operating hours tracking)

* id
* tenant_id
* asset_id
* recorded_by (user_id)
* recorded_at
* runtime_hours
* source (manual / iot_sensor / plc)
* work_order_id (nullable)

👉 Used for runtime-based maintenance scheduling (e.g., service every 500 operating hours).

---

---

## 🔬 CALIBRATION MANAGEMENT

---

### CALIBRATION_SCHEDULE

* id
* tenant_id
* asset_id (or component_id)
* interval_days
* interval_type (days / usage_hours / cycle_count)
* interval_value
* last_calibration_date
* next_due_date
* standard_reference (e.g., ISO 17025)
* auto_create_work_order (boolean)
* responsible_role

---

### CALIBRATION_RECORD

* id
* tenant_id
* asset_id
* work_order_id (nullable)
* calibrated_by (user_id)
* calibrated_at
* result (pass / fail / adjusted)
* reference_standard
* measured_value
* expected_value
* tolerance
* uncertainty
* environmental_conditions (JSON — temperature, humidity)
* notes
* certificate_id

---

### CALIBRATION_CERTIFICATE

* id
* tenant_id
* calibration_record_id
* certificate_number
* issued_by
* issued_at
* valid_until
* document_url

---

---

## 🔄 ASSET TRANSFER

---

### ASSET_TRANSFER_LOG

* id
* tenant_id
* asset_id
* from_site_id
* to_site_id
* transferred_by (user_id)
* transferred_at
* reason
* status (initiated / in_transit / received / cancelled)
* received_by (user_id, nullable)
* received_at (nullable)
* notes

👉 **RULES:**

* Asset `site_id` updates ONLY when transfer status = `received`
* In-transit assets CANNOT have new work orders created against them
* Transfer history is preserved forever (append-only)
* Transfer creates a notification event
* PM schedules pause during transit, resume at destination

---

---

## ⏱️ DOWNTIME TRACKING

---

### DOWNTIME_RECORD

* id
* tenant_id
* asset_id
* work_order_id (nullable — downtime may be detected before WO is created)
* started_at (when asset actually went down)
* ended_at (nullable — null = still down)
* duration_minutes (calculated)
* cause_category (breakdown / planned_maintenance / waiting_for_parts / external / calibration / unknown)
* reported_by
* reported_at
* impact_description
* is_planned (boolean — true for scheduled PM downtime)

👉 **METRICS THIS ENABLES:**

* MTBF (Mean Time Between Failures) = total_operating_hours / number_of_failures
* MTTR (Mean Time To Repair) = total_repair_time / number_of_repairs
* Availability % = (total_time - downtime) / total_time × 100
* OEE (Overall Equipment Effectiveness) = Availability × Performance × Quality

---

---

## 🏢 VENDOR MANAGEMENT

---

### VENDOR

* id
* tenant_id
* name
* vendor_code (unique per tenant)
* contact_name
* contact_phone
* contact_email
* address
* specializations (JSON — e.g., ["electrical", "hvac", "atm", "fleet"])
* is_internal (boolean — false for third-party)
* rating (calculated from service performance)
* is_active (boolean)

---

### SERVICE_CONTRACT (WARRANTY / AMC / INSURANCE)

* id
* tenant_id
* asset_id (nullable — can be per-asset)
* asset_category_id (nullable — covers all assets of a category)
* contract_type (warranty / amc / extended_warranty / insurance / rental_service)
* vendor_id (FK → VENDOR)
* contract_number
* start_date
* end_date
* coverage_type (full / parts_only / labor_only / parts_and_labor)
* response_sla_minutes (vendor's committed response time)
* resolution_sla_minutes (vendor's committed resolution time)
* cost_per_period
* cost_period (monthly / quarterly / annually)
* auto_renew (boolean)
* renewal_reminder_days (days before expiry to notify)
* terms_document_url
* is_active (boolean)

👉 **RULES:**

* When creating a work order, system auto-checks active contracts for the asset
* If asset is under warranty/AMC → show warning: "Covered under [contract]. Contact vendor [name]."
* If warranty would be voided by in-house repair → block with override requiring supervisor approval
* Track vendor SLA performance against contractual commitments
* Alert on upcoming contract expiry (renewal_reminder_days before end_date)
* Expired contracts → auto-set `is_active = false`

---

---

# ⚙️ WORK ORDER SYSTEM

---

## WORK_ORDER

* id
* tenant_id
* type (preventive / corrective / breakdown / inspection / calibration / installation / decommissioning / field_service / qco)
* priority (low / medium / high / critical)
* status (draft / created / dispatched / assigned / in_progress / paused / completed / approved / cancelled)
* created_by
* created_at
* dispatched_at (for field service)
* assigned_at
* started_at
* completed_at
* approved_at
* version (optimistic locking)
* reassignment_count
* progress_percentage
* is_field_service (boolean)
* site_id (where the work happens)
* dispatch_latitude (for field dispatch)
* dispatch_longitude
* estimated_travel_minutes
* actual_travel_minutes
* arrived_at
* geofence_verified (boolean — did worker enter the geofence?)
* customer_contact_name
* customer_contact_phone
* scheduled_date (for preventive maintenance)
* breakdown_reason_id (nullable — a reason from the tenant's own list; breakdowns only, issue #75; the field and its rules are built, the API and screens are not)

👉 **In the code today** (`WorkOrderType` and `WorkOrderStatus` in `libs/domain`): the types are `maintenance`, `breakdown`, `qco` and `predictive`; the statuses are `draft`, `created`, `assigned`, `in_progress`, `paused`, `completed`, `approved`, `cancelled` and `reopened`. The other types listed above and the `dispatched` status are from the original design and are not in the code.

---

## WORK_ORDER_ASSET

* id
* tenant_id
* work_order_id
* asset_id

---

## WORK_ORDER_HISTORY (APPEND ONLY)

* id
* tenant_id
* work_order_id
* event_type
* from_user_id
* to_user_id
* reason
* timestamp
* metadata (JSON)

---

---

# 📅 PREVENTIVE MAINTENANCE

---

## MAINTENANCE_SCHEDULE

* id
* tenant_id
* asset_id
* checklist_template_id
* interval_type (days / hours / cycles / usage_count / odometer_km / odometer_miles / runtime_hours)
* interval_value
* last_executed_date
* last_executed_odometer (nullable — for fleet odometer-based PM)
* last_executed_runtime_hours (nullable — for machine runtime-based PM)
* next_due_date
* next_due_odometer (nullable — for fleet odometer-based PM)
* next_due_runtime_hours (nullable — for machine runtime-based PM)
* auto_create_work_order (boolean)
* priority_override (nullable)
* is_active (boolean)

👉 System auto-creates work orders when `next_due_date` is reached, usage threshold is hit, or odometer crosses `next_due_odometer`.

👉 **PM AUTO-CREATE EDGE CASE RULES:**

1. If previous PM work order for same asset + schedule is still `in_progress` or `assigned` → DO NOT create a new one. Log a `pm_skipped_duplicate` warning event instead.
2. If asset status = `maintenance` or `disposed` or `decommissioned` → skip, reschedule to next interval.
3. If asset is `in_transit` (active ASSET_TRANSFER_LOG) → pause PM schedule, resume when transfer status = `received`.
4. If due date falls on a holiday (per BUSINESS_CALENDAR) → configurable per tenant: `skip_to_next_business_day` (default) OR `create_anyway`.
5. If auto-created WO is not started within `escalation_delay_days` (configurable, default: 3) → auto-escalate to supervisor.
6. PM schedule `is_active = false` → no auto-creation. Must be explicitly re-activated.

---

---

# 📋 TEMPLATE LAYER (DESIGN TIME)

---

## CHECKLIST_TEMPLATE

* id
* tenant_id
* name
* category_id
* operation_type (preventive / corrective / inspection / calibration / field_service / qco / patrol)

---

## TASK_TEMPLATE

* id
* tenant_id
* checklist_template_id
* name
* description
* sla_minutes
* assigned_role
* estimated_duration_minutes
* is_mandatory (boolean)
* group_id (integer) ← phase grouping
* sequence_order (integer)
* requires_photo (boolean)
* requires_signature (boolean)
* requires_measurement (boolean)

---

## TASK_TEMPLATE_DEPENDENCY

* id
* tenant_id
* task_template_id
* depends_on_task_template_id

---

👉 RULES:

* dependency > group > sequence
* no circular dependencies
* group defines execution phase

---

---

# ⚙️ EXECUTION LAYER (RUNTIME)

---

## WO_TASK

* id
* tenant_id
* work_order_id
* task_template_id
* asset_id (nullable)
* name
* description
* status (assigned / in_progress / paused / unable_to_fix / completed)
* sla_minutes
* assigned_role
* estimated_duration_minutes
* started_at
* completed_at
* actual_duration
* sla_breached
* is_paused
* pause_count
* total_pause_duration_minutes
* current_pause_started_at (nullable — set when paused, cleared when resumed)
* pause_reason (nullable — waiting_for_parts / preempted / worker_break / external_dependency / other)
* sla_remaining_minutes (recalculated on each resume — original SLA minus active working time)
* version
* photo_urls (JSON array)
* measurement_value
* measurement_unit
* notes

---

## WO_TASK_ASSIGNMENT

* id
* tenant_id
* wo_task_id
* user_id
* role
* status
* assigned_at
* started_at
* completed_at

---

---

# 👥 USER & WORKFORCE

> **Note:** User management is handled by the centralized IAM system. The models below define what MMS needs from IAM and how it tracks workforce operations.

---

## USER (IAM-sourced)

* id (from IAM)
* tenant_id (from IAM)
* name (from IAM)
* role (mechanic / electrician / plumber / hvac_technician / field_technician / network_engineer / atm_technician / calibration_tech / fleet_mechanic / driver / inspector / supervisor / dispatcher / admin)
* skills (JSON)
* skill_level
* gps_enabled (boolean)

---

## POOL (WORK LOCATION)

* id
* tenant_id
* name
* asset_location_ids (the asset locations grouped into this pool)
* fallback_pool_id (nullable — tried next when nobody suitable is logged into this pool)

👉 **Agreed model (owner decision, issue #116, not yet built):** a pool is a **work location**: a named group of **asset locations** (defined under ASSET) that the tenant sets up to match how its maintenance teams work, for example all utility rooms of a unit as one pool. An asset location belongs to exactly one pool. A maintenance worker logs into one pool for the shift. A breakdown is offered only to workers logged into the pool that contains the asset's asset location and who hold the trade (for example electrician) that the breakdown's reason requires.

👉 **In the code today:** `Pool` has `name`, `locationIds` and `skillType`, and assignment filters by role across the whole tenant.

---

## WORKER_SESSION (SHIFT-AWARE)

* id
* tenant_id
* user_id
* pool_id
* work_date
* shift_start
* shift_end
* checkin_time
* checkout_time
* status (active / break / checked_out)
* checkin_latitude (for field workers)
* checkin_longitude

---

## WORKER_LOCATION (GPS TRACKING — FIELD WORKERS ONLY)

* id
* tenant_id
* user_id
* latitude
* longitude
* accuracy_meters
* timestamp
* battery_level
* is_moving (boolean)

👉 Updated periodically from mobile app. Used for proximity-based assignment and geofence verification.

---

## TRAVEL_LOG (FIELD SERVICE)

* id
* tenant_id
* work_order_id
* user_id
* departed_at
* arrived_at
* departed_site_at
* distance_km
* travel_duration_minutes

---

---

# ⚖️ ASSIGNMENT ENGINE

---

## LOAD CALCULATION

```
load_score = Σ (task_weight × SLA_priority × status_factor)
```

---

## STATUS FACTOR

* assigned → 0.5
* in_progress → 1
* paused → 0.7

---

## ASSIGNMENT FLOW

```
1. Filter by skill (allow limited cross-skill)
2. Filter active worker sessions
3. Calculate load_score
4. Identify idle workers
5. For field service: calculate proximity (GPS distance to site)
6. Select:
    - idle worker OR
    - lowest load worker
    - for field: prefer closest eligible worker
7. If critical → allow preemption
8. Assign
9. Log decision
```

---

## IDLE DEFINITION

```
idle =
  no in_progress tasks
  AND no assigned tasks
  AND active session
```

---

---

# ⏸️ PREEMPTION (TASK PAUSE)

---

RULES:

* Only if new priority ≥ current
* Max 1 paused task per user
* System/supervisor triggered only

---

---

# 🔄 REASSIGNMENT

---

TRIGGERS:

* unable_to_fix
* SLA risk
* not started
* field worker out of range

---

TRACK:

* reassignment_count
* reason

---

---

# 🔒 CONCURRENCY CONTROL

---

## VERSIONING

* version column in WORK_ORDER & WO_TASK

---

## UPDATE RULE

```
UPDATE ... WHERE id = ? AND version = ?
```

---

## DOUBLE ASSIGNMENT PREVENTION

👉 **Problem:** Two dispatchers simultaneously assign the same worker. Or two workers tap "Accept" on the same work order.

**Rules:**

1. Assignment engine MUST check worker's current active task count AT assignment time (not cached) using `SELECT FOR UPDATE` on the worker's task assignments.
2. If worker already has `max_concurrent_tasks` (configurable per pool, default: 3) → reject assignment with error: `WorkerAtCapacityError`.
3. If work order is already assigned to another worker → second dispatcher sees: "Already assigned to [name] at [time]". Return `AlreadyAssignedError`.
4. If two workers tap "Accept" on the same unassigned work order → first commit wins (optimistic lock on WO version). Second worker sees: "This work order was just claimed by [name]."
5. Database transaction isolation level for assignment operations: `SERIALIZABLE` or `SELECT FOR UPDATE` on the WO_TASK row.

---

---

# 📱 QR / NFC INTERACTION

---

Scan Asset QR or NFC →

* Show asset details (location, calibration status, warranty)
* Show active work orders
* Show assignment

---

Actions:

| State       | Action   |
| ----------- | -------- |
| assigned    | start    |
| in_progress | complete |
| other       | view     |

---

---

# ⏱️ SLA ENGINE (CONFIGURABLE)

---

## SLA_POLICY

* id
* tenant_id
* asset_category_id (nullable — for category-specific SLAs)
* work_order_type
* priority
* response_time_minutes
* resolution_time_minutes
* warning_threshold_percent (default: 70)
* escalation_threshold_percent (default: 90)
* calendar_id (FK → BUSINESS_CALENDAR — for business-hours-aware SLA)
* pause_on_task_pause (boolean, default: true — SLA clock pauses when task is paused)

---

## BUSINESS_CALENDAR

* id
* tenant_id
* name (e.g., "Factory Shift", "24/7 Field Service", "Office Hours")
* timezone
* work_days (JSON — e.g., [1,2,3,4,5] for Mon-Fri)
* work_start_time (e.g., "09:00")
* work_end_time (e.g., "17:00")
* is_24x7 (boolean — overrides work hours, SLA counts all hours)

---

## HOLIDAY

* id
* tenant_id
* calendar_id (FK → BUSINESS_CALENDAR)
* date
* name
* is_half_day (boolean)

👉 **SLA CALCULATION RULES:**

* SLA engine counts ONLY business hours from the linked calendar
* Holidays are excluded from SLA time
* If `is_24x7 = true` → count all hours (field service, critical assets)
* All timestamps stored in UTC, SLA calculated in Site's timezone
* DST transitions handled automatically via timezone-aware date math

---

## METRICS

* Response Time = first_action - assigned_at
* Start Delay = started_at - assigned_at
* MTTR = completed_at - started_at
* Travel Time = arrived_at - dispatched_at (field service)

---

## ALERTS

* warning_threshold% → warning
* escalation_threshold% → escalation
* 100% → breach

---

---

# 📊 ASSIGNMENT LOG

---

## ASSIGNMENT_LOG

* id
* tenant_id
* work_order_id
* selected_user_id
* load_score
* was_idle
* was_preempted
* was_proximity_based (boolean — field service)
* distance_km (for field service)
* previous_task_id
* decision_reason
* timestamp

---

---

# 🧪 INSPECTION SYSTEM

---

## INSPECTION

* id
* tenant_id
* work_order_id
* asset_id
* inspector_id
* status (pending / passed / failed)
* remarks

---

## INSPECTION_ITEM

* id
* tenant_id
* inspection_id
* name
* status
* photo_url
* measured_value
* expected_value
* notes

---

## INSPECTION_SIGNATURE

* id
* tenant_id
* inspection_id
* signed_by
* role
* signed_at
* meaning (e.g., "Inspected", "Approved", "Verified")

---

---

# 🔐 COMPLIANCE LAYER

---

## AUDIT_LOG

* id
* tenant_id
* entity_type
* entity_id
* action
* old_value (JSON)
* new_value (JSON)
* performed_by
* performed_at
* reason
* request_id
* correlation_id
* trace_id

---

## ELECTRONIC_SIGNATURE

* id
* tenant_id
* entity_type
* entity_id
* signed_by
* signed_at
* meaning

---

---

# 🔧 SPARE PARTS & INVENTORY (PLUGGABLE)

> **Architecture:** Spare parts is a pluggable interface. MMS defines the contract. The implementation can be:
> - MMS built-in inventory (default)
> - Third-party inventory system adapter (SAP, Oracle, etc.)

---

## INVENTORY INTERFACE (libs/domain)

```
interface InventoryService {
  checkAvailability(partId, siteId, quantity): Promise<AvailabilityResult>
  reserveParts(woTaskId, parts: PartReservation[]): Promise<ReservationResult>
  consumeParts(woTaskId, parts: PartConsumption[]): Promise<void>
  getPartsBySite(siteId): Promise<SparePart[]>
}
```

---

## SPARE_PART (DEFAULT IMPLEMENTATION)

* id
* tenant_id
* name
* part_number
* category
* site_id
* current_stock
* min_stock
* max_stock
* unit_cost
* unit_of_measure

---

## SPARE_PART_USAGE

* id
* tenant_id
* wo_task_id
* spare_part_id
* quantity
* used_by (user_id)
* used_at
* cost

---

---

# 🔐 SECURITY

---

* AES-256 encryption (at rest)
* TLS 1.3 (in transit)
* RBAC (from centralized IAM)
* Tenant isolation (tenant_id on every table)
* Auth: JWT from centralized IAM

---

---

# 🌐 OFFLINE SUPPORT

---

## EDGE_EVENT

* id
* tenant_id
* device_id
* user_id
* event_type
* payload
* sync_status (pending / synced / conflict / failed)
* version
* created_at (device local time)
* synced_at (nullable)
* conflict_type (nullable — double_claim / status_regression / measurement_conflict / reassignment_conflict)
* conflict_resolved_by (nullable — auto / manual)
* conflict_resolution (nullable — accepted / rejected / merged)
* conflicting_event_id (nullable — the event this conflicts with)

---

## OFFLINE CONFLICT RESOLUTION STRATEGY

👉 **Problem:** Workers operate offline in basements (ATMs), remote towers (telecom), or poor-connectivity areas. When they sync, their local state may conflict with server state.

**Resolution rules:**

| Conflict Type | Resolution | Rationale |
|---|---|---|
| Task completion vs reassignment | Completion wins | Work was already done, can't un-do physical repair |
| Double work order claim | First-synced wins, second gets notified | Prevent duplicate work |
| Odometer/measurement conflict | Latest timestamp wins | Most recent reading is most accurate |
| Status forward vs backward | Forward wins (completed > in_progress > assigned) | Can't un-complete work |
| Photo/evidence upload | Merge (keep both) | Never discard evidence |

**Flow:**

1. Offline → store EDGE_EVENT locally with device timestamp
2. Online → sync all pending events to server in chronological order
3. Server detects conflict → apply resolution rules
4. If `auto` resolution fails → mark `conflict_resolved_by = manual`, alert supervisor
5. All conflict resolutions are audit-logged

---

## GPS RELIABILITY HANDLING (FIELD SERVICE)

👉 **Problem:** GPS is unreliable indoors, in basements, in dense urban areas. Battery-saving modes reduce accuracy.

**Rules:**

1. Geofence check MUST consider `accuracy_meters` from WORKER_LOCATION.
2. If `accuracy_meters > geofence_radius` → mark arrival as `unverified` (NOT `failed`). Alert supervisor for manual verification.
3. If no GPS signal for >30 minutes during an active field work order → send `gps_signal_lost` alert to supervisor.
4. Manual override: supervisor can mark arrival as `verified_manual` with reason text.
5. If device battery < 15% → send `low_battery` alert to dispatcher for contingency planning.
6. GPS position is NOT required for inhouse work orders — only for field/fleet operations.
7. If worker reports arrival but GPS shows >2km from site → flag as `location_mismatch`, require supervisor review before task can start.

---

---

# 📊 SUPERVISOR DASHBOARD

---

* Live worker load
* Idle workers
* Active breakdowns
* SLA alerts
* Assignment distribution
* Field worker map (GPS positions)
* Calibration due / overdue
* Preventive maintenance upcoming
* Spare parts low stock alerts

---

---

# 🔔 NOTIFICATION SYSTEM

---

## CHANNELS

* Push notification (mobile)
* In-app notification
* Email (via integration)
* SMS (via integration)

---

## EVENT TRIGGERS

* Work order assigned / dispatched
* SLA warning / escalation / breach
* Task reassigned
* Work order approved / rejected
* Calibration due / overdue
* Preventive maintenance due
* Spare part low stock
* Field worker arrived at site
* Geofence entry / exit

---

---

# 🗑️ DATA RETENTION & SOFT DELETE POLICY

---

👉 **Compliance-first rule: NEVER hard-delete core domain data.**

## RULES

1. Core domain tables (Asset, WorkOrder, WoTask, AuditLog, CalibrationRecord, DowntimeRecord, ServiceContract) use `is_deleted` + `deleted_at` soft delete.
2. Disposed/decommissioned assets become read-only but remain queryable for audit purposes.
3. Completed work orders are archived but NEVER deleted.
4. Audit logs and inspection signatures are IMMUTABLE — no soft delete, no update, append-only.
5. Data retention period is configurable per tenant (e.g., `audit_retention_years: 7` for GMP compliance, `wo_retention_years: 5`).
6. Purge (actual hard deletion) is ONLY available via admin ops tooling, requires e-signature, and is audit-logged.
7. All listing/query APIs filter `is_deleted = false` by default. Archived views explicitly include deleted records.
8. Cascade: soft-deleting an Asset soft-deletes its extension profiles (VehicleProfile, MachineProfile) but NOT its work order history.

---

---

# 🌍 TIMEZONE-AWARE OPERATIONS

---

## RULES

1. All timestamps in database are stored in **UTC**.
2. All API responses include timestamps in UTC with ISO 8601 format (`2026-05-01T11:00:00Z`).
3. Display timezone is determined by the user's locale (from IAM JWT claims).
4. **SLA calculation uses the Site's timezone** (where the work happens), NOT the user's timezone.
5. Business calendar `HOLIDAY` and `BUSINESS_CALENDAR` are timezone-specific.
6. DST transitions are handled automatically via timezone-aware date math (use IANA timezone database, e.g., `Asia/Dhaka`, `America/New_York`).
7. When a field worker crosses timezones during a work order, the SLA continues to count against the Site's timezone.
8. Reports allow timezone selection for display but always compute from UTC source data.

---

---

# 🔌 EXTENSION PROFILE QUERY PERFORMANCE

---

👉 **Problem:** Universal Asset table + extension profiles = JOIN-heavy queries at scale.

## MITIGATION STRATEGIES

1. **Eager load only the relevant profile:** The query knows the `asset_type` from Asset. Only JOIN the matching profile table (VEHICLE_PROFILE for `vehicle`, MACHINE_PROFILE for `machine`). Never JOIN all profile tables.
2. **Denormalize display fields:** Add a computed `display_subtitle` column on Asset (e.g., "Toyota Hilux • ABC-1234" or "CNC #7 • 15kW"). Recomputed on profile update, not on read.
3. **Composite indexes:** `(tenant_id, asset_type, status)` on Asset table for filtered listings. `(tenant_id, asset_id)` on all profile tables.
4. **Dashboard materialized views:** For cross-type aggregation queries (e.g., "total downtime across all asset types"), use materialized views refreshed on schedule.
5. **Pagination:** All asset listing APIs MUST be paginated. No unbounded `SELECT *` queries.

---

---

# 📥 TENANT DATA IMPORT & ONBOARDING

---

👉 **40-80% of CMMS implementations fail due to poor data migration.** We must solve this.

## IMPORT SYSTEM

1. Provide downloadable **CSV/Excel import templates** per asset type (machine, vehicle, general, etc.).
2. **Validation engine** checks on upload:
   - Required fields present
   - No duplicate serial numbers within tenant
   - Valid category_id, site_id references
   - Valid enum values (status, mobility, ownership, asset_type)
   - Extension profile fields valid for the declared asset_type
3. **Preview mode:** "Here's what will be imported. 3,247 valid rows. 47 errors found. Download error report."
4. **Transactional import:** If import fails mid-way, ALL changes are rolled back (database transaction).
5. **Rollback capability:** Imports are tracked with `import_batch_id`. Admin can undo an entire batch.
6. **Audit logged:** Every import is recorded as an audit event with user_id, timestamp, row counts, error counts.
7. **Rate limited:** One active import per tenant at a time. Large imports (>10,000 rows) run async with progress tracking.

---

---

# ⚡ RATE LIMITING & MULTI-TENANT FAIRNESS

---

## RULES

1. **Per-tenant rate limits** (configurable per subscription tier):
   - Basic: 100 requests/minute
   - Professional: 500 requests/minute
   - Enterprise: 2,000 requests/minute
2. **Heavy operations** (reports, bulk export, data import) are async with job queue — they do NOT count against API rate limits.
3. All API responses include headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
4. Rate limit exceeded → return `429 Too Many Requests` with `Retry-After` header.
5. **Per-user sub-limits:** Within a tenant's quota, individual users are limited to 50% of the tenant's total to prevent one user from starving others.
6. **Background job fairness:** Job queue uses round-robin per tenant — one tenant's 10,000-row import does not block another tenant's report generation.

---

---

# ⚠️ ANTI-PATTERNS

---

* ❌ Asset = SKU
* ❌ Direct user assignment without load/skill/proximity check
* ❌ No audit trail
* ❌ No SLA
* ❌ No versioning
* ❌ Hard-coded industry logic — use tenant configuration
* ❌ Storing MMS business config in IAM — MMS manages its own config keyed by IAM tenant_id
* ❌ Tightly coupled inventory — use pluggable interface
* ❌ GPS tracking for inhouse workers — only for field workers
* ❌ Hard-deleting core domain data — use soft delete
* ❌ Unbounded queries without pagination
* ❌ SLA calculation without business hours — always use BUSINESS_CALENDAR
* ❌ Creating duplicate PM work orders for the same asset
* ❌ Assigning workers without checking current load
* ❌ Discarding offline evidence on conflict — always merge photos/evidence
* ❌ Industry-specific fields on the Asset table — use extension profiles

---

---

# 🚀 SCOPE AND ORDER OF WORK

---

This document does not set scope or order. The open GitHub issues do, in the layered order of [ADR-0055](../architecture/decisions/ADR-0055-delivery-discipline-architectural-freeze.md). [`FEATURES.md`](../../FEATURES.md) records what is built.

---

# 🔌 INTEGRATION ARCHITECTURE (PLATFORM LAYER)

---

## 🎯 OBJECTIVE

Design MMS as an **integration-first platform** that:

* Works with **existing plant/field systems (no rip & replace)**
* Supports **progressive adoption (manual → automated)**
* Enables **plug-and-play connectors for enterprise systems (SAP, etc.)**
* Simplifies **implementation + long-term AMS**

---

# 🧠 DESIGN PRINCIPLES

* Event-driven, not tightly coupled APIs
* Backward-compatible with manual workflows
* Configurable per tenant (in MMS, keyed by the IAM tenant_id)
* Observable and debuggable
* Plugin-based connectors
* Pluggable inventory (own or third-party)
* Pluggable route optimization (post-MVP)

---

# 🔄 HYBRID MODE (CRITICAL)

System must support:

```text
Mode 1: Manual Only (no integrations)
Mode 2: Partial Integration (WMS or MES only)
Mode 3: Full Integration (WMS + MES + HRIS + ERP)
```

👉 Implementation must NOT break when integration is missing.

---

# 🏗️ INTEGRATION LAYER

---

## COMPONENTS

```text
Inbound Adapters
Outbound Connectors
Event Bus
Mapping Layer
Plugin Engine
Retry Engine
Inventory Adapter (pluggable)
Route Optimization Adapter (pluggable, post-MVP)
```

---

---

# 📡 EVENT SYSTEM (CORE)

---

## EVENT

```md
- id
- event_type
- source_system
- payload (JSON)
- tenant_id
- correlation_id
- created_at
- processed_at
- status
```

---

## STANDARD EVENTS

```text
AssetCreated (WMS)
AssetCalibrationDue (Internal)
DowntimeDetected (MES/IoT)
ShiftUpdated (HRIS)
QCOPlanned (IE/Planning)
WorkOrderCreated (Internal)
WorkOrderDispatched (Internal — field service)
TaskCompleted (Internal)
CalibrationCompleted (Internal)
PreventiveMaintenanceDue (Internal)
SparePartLowStock (Internal/Inventory)
GeofenceEntry (Mobile)
GeofenceExit (Mobile)
```

---

👉 All integrations MUST use events—not direct DB writes.

---

# 🔌 INTEGRATION CONFIG

---

## INTEGRATION

```md
- id
- tenant_id
- system_name (WMS, MES, HRIS, ERP, SAP, Tally, InventorySystem)
- type (inbound / outbound)
- protocol (REST, webhook, MQTT, file)
- auth_type
- config (JSON)
- is_active
```

---

---

# 📊 INTEGRATION LOGGING (MANDATORY)

---

## INTEGRATION_LOG

```md
- id
- integration_id
- event_type
- payload (JSON)
- status (success / failure)
- error_message
- retry_count
- timestamp
```

---

# 🔁 RETRY ENGINE

---

## RULES

```text
On failure:
→ retry (exponential backoff)
→ max retries configurable
→ log failure
→ notify admin
```

---

---

# 🔄 DATA MAPPING LAYER

---

## DATA_MAPPING

```md
- id
- integration_id
- source_field
- target_field
- transformation_rule
```

---

## PURPOSE

* Handle schema differences across systems
* Avoid hardcoding transformations

---

---

# 🔌 PLUGIN CONNECTOR MODEL (CRITICAL)

---

## CONNECTOR

```md
- id
- name (SAP, Tally, MES-X, InventorySystem-X)
- system_type
- handler_class
- version
```

---

## EXAMPLES

* SAP Connector
* Tally Connector
* MES Connector
* HRIS Connector
* Third-party Inventory Connector

---

## RULES

* Each connector is **independent module**
* No core code changes required
* Versioned for upgrades

---

---

# 🔄 INBOUND FLOWS

---

## WMS → ASSET

```text
GRN Completed →
    Event →
    Mapping →
    Create Asset
```

---

## MES / IoT → WORK ORDER

```text
Downtime Signal →
    Event →
    Create Work Order (breakdown)
```

---

## HRIS → SHIFT

```text
Shift Roster →
    Update WORKER_SESSION
```

---

## IE / PLANNING → QCO

```text
Layout Plan →
    Create Work Order →
    Generate WO_TASK
```

---

## THIRD-PARTY INVENTORY → SPARE PARTS

```text
Stock Update →
    Event →
    Update Part Availability (via InventoryService interface)
```

---

---

# 🔄 OUTBOUND FLOWS

---

## MMS → ERP

* Maintenance cost
* Spare usage

---

## MMS → Notifications

* SLA breach alerts
* Assignment updates
* Calibration reminders
* Field dispatch notifications

---

## MMS → Analytics / BI

* Performance dashboards
* MTTR / ART
* Calibration compliance rates
* Field service efficiency (travel time, first-time fix rate)

---

## MMS → INVENTORY SYSTEM

* Part reservation requests
* Consumption records

---

---

# 🔐 SECURITY (INTEGRATIONS)

---

Supported:

* API Key
* OAuth2
* SAML (enterprise — via IAM)
* Certificate-based auth
* IP whitelisting

---

---

# 🧠 VERSIONING

---

```md
- api_version
- event_version
- connector_version
```

---

👉 Prevents breaking changes across integrations

---

---

# 📊 OBSERVABILITY

---

## TRACE FIELDS

```md
- request_id
- correlation_id
- trace_id
```

---

👉 Enables end-to-end tracking:

```text
WMS → Event → Work Order → Assignment → Field Dispatch → Travel → Arrival → Completion
```

---

---

# ⚙️ AMS (APPLICATION MAINTENANCE SUPPORT)

---

## REQUIREMENTS

* Integration logs UI
* Retry dashboard
* Failed event viewer
* Manual re-trigger option
* Health monitoring per connector
* Calibration compliance dashboard
* Field service performance metrics

---

---

# ⚠️ CRITICAL RULES

---

* ❌ No direct DB writes from external systems
* ❌ No tight coupling with SAP/MES
* ❌ No silent failures
* ❌ No missing logs
* ❌ No storing users, roles, permissions or branding in MMS — these always come from IAM. MMS business configuration stays in MMS, keyed by the IAM `tenant_id` (see Tenant Configuration)
* ❌ No hard-coding inventory — use pluggable interface

---

---

# 🚀 FINAL ARCHITECTURE VISION

---

```text
External Systems (WMS/MES/HRIS/ERP/Inventory)
   ↓
Integration Layer (Adapters + Plugins + Inventory Interface)
   ↓
Event Bus
   ↓
Core Platform (Asset + Calibration + Workflow + Assignment + SLA + Spare Parts)
   ↓
Outbound Connectors + Notifications
   ↓
Web Dashboard + Mobile App (with GPS + Offline)
   ↓
Centralized IAM (tenants, users, roles, theme)
```

---

# 🔥 FINAL NOTE

This system is:

* Multi-industry maintenance platform
* Workforce orchestration engine
* Field service management system
* Calibration management system
* Compliance-ready platform
* Integration-first architecture

NOT just maintenance software.

---
