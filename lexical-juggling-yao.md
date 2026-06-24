# Plan: 3-Industry Demo Seed Data (Pharma, Textile, Hospital)

## Context
You need realistic, demo-ready seed data for three industry verticals so you can run live demos.
The seed spans **two projects**:
- **IAM** (`D:\Personal\my-start-up\aiagentechx-iam`) — creates tenants, units, users, and permissions
- **MMS** (`D:\Personal\my-start-up\aiagentechx-mms`) — creates sites, assets, PM schedules, WOs, calibrations, incidents, batches

Both scripts use **hardcoded stable UUIDs** so MMS records always reference the correct IAM tenant/user IDs, and both scripts are **idempotent** (safe to re-run with ON CONFLICT / findOne-or-create pattern).

---

## Two Files to Create

### File 1 — IAM Demo Seed
**Path:** `D:\Personal\my-start-up\aiagentechx-iam\packages\services\iam-service\src\seed-demo-industries.ts`

**Pattern:** Mirrors existing `seed.ts` exactly. Uses hardcoded entity IDs so UUIDs are stable across re-runs.

**What it creates per industry (×3):**
| Record | Count | Notes |
|--------|-------|-------|
| ClientEntity | 1 | = tenant; hardcoded UUID |
| ClusterEntity | 1 | shared `DEMO_CLUSTER` (create once) |
| UnitEntity | 1 | main plant/hospital |
| AuthenticationEntity | 3 | email + bcrypt hash |
| UserEntity | 3 | linked to client + unit |
| RolesEntity | 3 | Executor / Approver / Planner per industry |
| UserRolesEntity | 3 | assign role to each user |
| users_to_units (raw SQL) | 3 | map users to unit |
| ApplicationEntity | 1 | MMS app (shared, idempotent) |
| SubMenu + Scope + Permission + RolePermission | ×paths | grants all demo paths to all roles |

**Run command:**
```
cd D:\Personal\my-start-up\aiagentechx-iam\packages\services\iam-service
npx ts-node -r tsconfig-paths/register src/seed-demo-industries.ts
```

---

### File 2 — MMS Demo Seed
**Path:** `D:\Personal\my-start-up\aiagentechx-mms\apps\api\scripts\seed-demo-industries.ts`

**Pattern:** Mirrors existing `seed-process-definitions.ts`. Uses `AppDataSource` directly.

**Run command:**
```
cd D:\Personal\my-start-up\aiagentechx-mms
npx ts-node -r tsconfig-paths/register apps/api/scripts/seed-demo-industries.ts
```

---

## Stable Hardcoded UUIDs

```
PHARMA
  tenantId  11100001-1111-4111-a111-111111111111
  unitId    11100001-1111-4111-a111-111111111112
  user1 id  11100001-1111-4111-a111-111111111101  (Rajesh Kumar — Executor)
  user2 id  11100001-1111-4111-a111-111111111102  (Dr. Priya Sharma — Approver)
  user3 id  11100001-1111-4111-a111-111111111103  (Vijay Mehta — Planner)
  auth1 id  11100001-1111-4111-a111-111111110001
  auth2 id  11100001-1111-4111-a111-111111110002
  auth3 id  11100001-1111-4111-a111-111111110003

TEXTILE
  tenantId  22200002-2222-4222-a222-222222222221
  unitId    22200002-2222-4222-a222-222222222222
  user1 id  22200002-2222-4222-a222-222222222201  (Suresh Patel — Raiser)
  user2 id  22200002-2222-4222-a222-222222222202  (Ramesh Shah — Approver)
  user3 id  22200002-2222-4222-a222-222222222203  (Dinesh Joshi — Executor)
  auth1 id  22200002-2222-4222-a222-222222220001
  auth2 id  22200002-2222-4222-a222-222222220002
  auth3 id  22200002-2222-4222-a222-222222220003

HOSPITAL
  tenantId  33300003-3333-4333-a333-333333333331
  unitId    33300003-3333-4333-a333-333333333332
  user1 id  33300003-3333-4333-a333-333333333301  (Ananya Reddy — Executor)
  user2 id  33300003-3333-4333-a333-333333333302  (Dr. Sanjay Krishnan — Planner)
  user3 id  33300003-3333-4333-a333-333333333303  (Kavita Iyer — Planner)
  auth1 id  33300003-3333-4333-a333-333333330001
  auth2 id  33300003-3333-4333-a333-333333330002
  auth3 id  33300003-3333-4333-a333-333333330003
```

---

## Demo Login Credentials

### Pharma — "SunPharma Manufacturing Demo"
| Name | Email | Password | Role |
|------|-------|----------|------|
| Rajesh Kumar | rajesh.kumar@demo-pharma.com | Demo@Pharma1! | Floor Operator (EXECUTOR) |
| Dr. Priya Sharma | priya.sharma@demo-pharma.com | Demo@Pharma2! | QA Manager (APPROVER) |
| Vijay Mehta | vijay.mehta@demo-pharma.com | Demo@Pharma3! | Maintenance Engineer (PLANNER) |

### Textile — "Arvind Mills Demo"
| Name | Email | Password | Role |
|------|-------|----------|------|
| Suresh Patel | suresh.patel@demo-textile.com | Demo@Textile1! | Machine Operator (RAISER) |
| Ramesh Shah | ramesh.shah@demo-textile.com | Demo@Textile2! | Production Supervisor (APPROVER) |
| Dinesh Joshi | dinesh.joshi@demo-textile.com | Demo@Textile3! | Maintenance Technician (EXECUTOR) |

### Hospital — "Apollo Healthcare Demo"
| Name | Email | Password | Role |
|------|-------|----------|------|
| Ananya Reddy | ananya.reddy@demo-hospital.com | Demo@Hospital1! | Biomedical Engineer (EXECUTOR) |
| Dr. Sanjay Krishnan | sanjay.krishnan@demo-hospital.com | Demo@Hospital2! | Biomedical Tech Manager (PLANNER) |
| Kavita Iyer | kavita.iyer@demo-hospital.com | Demo@Hospital3! | Facility Manager (PLANNER) |

---

## MMS Seed Data Per Industry

### 1. PHARMA — SunPharma Manufacturing Plant, Visakhapatnam

**Topology (4 nodes):**
```
PlantHospital "Tablet Block A"
  └── LineWardUnit "Tablet Compression Line"
        └── Zone "Zone TC-01 (Compression Room)"
```

**12 Assets (real machines):**
| Name | Manufacturer | Model | Type | Calibration? |
|------|-------------|-------|------|-------------|
| Tablet Press #1 | Cadmach | CPC-45 | machine | No |
| Tablet Press #2 | Fette | 2200i | machine | No |
| Fluid Bed Processor | GEA Aeromatic | MP-2 | equipment | No |
| High Shear Granulator | GEA Collette | Gral 75 | equipment | No |
| Capsule Filling Machine | Bosch | GKF 702 | machine | No |
| Blister Packaging Line | Romaco Siebler | HM 1 | machine | No |
| Analytical Balance | Mettler Toledo | XPR205 | instrument | **Yes** — ISO 8655 |
| Water Purification System | Millipore | Milli-Q Integral 15 | equipment | **Yes** — USP <1231> |
| Autoclave | Steris | SV-116 | equipment | **Yes** — EN 285 |
| Stability Chamber | Binder | MK 720 | equipment | **Yes** — ICH Q1A |
| HVAC Air Handling Unit | Siemens | AHU-P1 | facility | No |
| Tablet Hardness Tester | Alphatec | ATL-100 | instrument | **Yes** |

**5 PM Schedules:**
1. Weekly Tablet Press Lubrication (Cadmach CPC-45) — mechanical, 7 days
2. Monthly HVAC Filter & Coil Inspection — hvac, 30 days
3. Quarterly Autoclave Validation (BQ test) — safety, 90 days, requiresPermit: true
4. Monthly Analytical Balance Calibration — calibration, 30 days
5. Semi-annual Stability Chamber Qualification — calibration, 180 days

**4 Work Orders:**
1. "Tablet Press #1 — punch & die wear check" — maintenance, medium, created, Rajesh
2. "Granulator blade assembly — replacement due" — breakdown, high, in_progress, Vijay
3. "Blister line — film web tension alarm" — breakdown, critical, created, Vijay
4. "Analytical balance calibration overdue" — qco, low, created, Priya

**2 Pharma Batches:**
1. `TAB-2026-0052` Atorvastatin 10mg — status: in_clearance, topologyNodeId: Zone TC-01
2. `TAB-2026-0051` Metformin 500mg — status: completed

**1 Incident:** "Minor hydraulic fluid leak at Tablet Press #1 — spill contained, area cleaned"

---

### 2. TEXTILE — Arvind Mills, Ahmedabad

**Topology (3 nodes):**
```
PlantHospital "Spinning & Weaving Block"
  └── LineWardUnit "Spinning Section"
  └── LineWardUnit "Weaving Hall"
```

**12 Assets:**
| Name | Manufacturer | Model | Type |
|------|-------------|-------|------|
| Ring Frame #1 | Lakshmi Machine Works | LRT 1008 | machine |
| Ring Frame #2 | Lakshmi Machine Works | LRT 1008 | machine |
| Vortex Spinner | Murata Machinery | MVS 861 | machine |
| Air Jet Loom #1 | Tsudakoma | ZAX-9100 | machine |
| Air Jet Loom #2 | Tsudakoma | ZAX-9100 | machine |
| Rapier Loom | Picanol | Omni Plus 800 | machine |
| Carding Machine | Trutzschler | TC 15 | machine |
| Circular Knitting Machine | Mayer & Cie | MV3.2 S | machine |
| Flat Knitting Machine | Stoll | CMS 530 HP | machine |
| Package Dyeing Machine | Thies | Eco-Bloc Plus | equipment |
| Stenter Frame | Brückner | POWER-FRAME | equipment |
| Automated Cutting System | Gerber | Paragon HX | equipment |

**5 PM Schedules:**
1. Weekly Air Jet Loom Reed Cleaning — mechanical, 7 days
2. Weekly Ring Frame Spindle Lubrication — mechanical, 7 days
3. Monthly Dyeing Machine Temperature Sensor Calibration — electrical, 30 days
4. Monthly Carding Cylinder Surface Inspection — mechanical, 30 days
5. Quarterly Stenter Chain & Clip Inspection — mechanical, 90 days

**4 Work Orders:**
1. "Rapier Loom — weft insertion failure (shuttle jam)" — breakdown, high, in_progress, Dinesh
2. "Ring Frame #1 — 30 spindle bearing replacements" — maintenance, medium, created, Dinesh
3. "Dyeing machine — temperature controller fault" — breakdown, critical, created, Suresh
4. "Stenter — heating element #3 burnout" — maintenance, low, created, Ramesh

**1 Incident:** "Near-miss: Worker hand caught in ring frame drafting zone — production halted, JSA raised"

---

### 3. HOSPITAL — Apollo Healthcare, Hyderabad

**Topology (5 nodes):**
```
PlantHospital "Main Hospital Building"
  └── LineWardUnit "ICU Wing"
        └── Zone "ICU Bay A (Beds 1–8)"
  └── LineWardUnit "OT Block"
  └── LineWardUnit "Lab & Pathology"
```

**12 Assets (all linked to topology zones):**
| Name | Manufacturer | Model | Type | Calibration? | AEM? |
|------|-------------|-------|------|-------------|------|
| Ventilator #1 (ICU) | Maquet | Servo-i | equipment | No | high_risk |
| Ventilator #2 (ICU) | Dräger | Evita Infinity V500 | equipment | No | high_risk |
| Patient Monitor #1 | Philips | IntelliVue MX700 | instrument | **Yes** — TJC | medium_risk |
| Patient Monitor #2 | Philips | IntelliVue MX700 | instrument | **Yes** | medium_risk |
| MRI Scanner 1.5T | GE Healthcare | Signa Artist | equipment | No | high_risk |
| CT Scanner | Siemens Healthineers | SOMATOM go.Up | equipment | **Yes** — AERB | high_risk |
| Ultrasound System | Philips | Affiniti 70G | instrument | No | medium_risk |
| Dialysis Machine #1 | Fresenius | 4008S HDF | equipment | No | high_risk |
| Dialysis Machine #2 | Fresenius | 4008S HDF | equipment | No | high_risk |
| Electrosurgical Unit | Stryker | Quantum HD | equipment | No | medium_risk |
| Anaesthesia Machine | Dräger | Primus Infinity | equipment | No | high_risk |
| Steam Sterilizer | Getinge | HS33 | equipment | **Yes** — ISO 11135 | medium_risk |

**5 PM Schedules:**
1. Monthly Ventilator Preventive Maintenance — mechanical, 30 days, aemEligible: true, high_risk
2. Monthly Dialysis Machine PM — mechanical, 30 days, aemEligible: true, high_risk
3. Monthly Patient Monitor Functional Check — electrical, 30 days, aemEligible: true, medium_risk
4. Semi-annual Anaesthesia Machine Full Service — mechanical, 180 days, requiresPermit: true, high_risk
5. Quarterly MRI Scanner Cryogen Level Check — facility, 90 days

**4 Work Orders:**
1. "ICU Ventilator #2 — high pressure alarm not silencing" — breakdown, critical, in_progress, Ananya
2. "Dialysis machine #2 — conductivity sensor fault" — breakdown, high, created, Ananya
3. "MRI Scanner — bore lighting lamp replacement" — maintenance, low, created, Sanjay
4. "OT Anaesthesia machine — pre-operative season PM" — qco, high, created, Sanjay

**4 Calibration Schedules:**
1. Philips Patient Monitor MX700 — 6 months, TJC/NABH standard
2. Mindray BS-800 Biochemistry Analyzer — 3 months, NABL
3. Getinge HS33 Sterilizer (Bowie-Dick test) — 30 days, ISO 11135
4. CT Scanner dose calibration — 365 days, AERB guidelines

**1 Incident:** "ICU Ventilator #2 alarm failure — patient on manual ventilation for 12 minutes. RCA initiated."

---

## Key Technical Notes

### IAM Seed Implementation
- Use `new Entity(); entity.id = KNOWN_UUID; repo.save(entity)` to insert with stable IDs
- Idempotency: wrap each block in `findOne({ where: { id: KNOWN_UUID } }) ?? create()`
- Bcrypt hash at cost 10 for all passwords
- users_to_units via raw SQL with `ON CONFLICT DO NOTHING` (same as existing seed.ts)
- All 3 industries share the same MMS Application entity (id: `ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50`)
- Menu paths to grant: all existing paths from seed.ts PLUS `/line-clearance`, `/ehs`, `/predictive`, `/iot`, `/field-service`, `/assets`, `/sites`, `/workforce`, `/preventive-maintenance`

### MMS Seed Implementation
- Use `AppDataSource` from `@aiagentechx-mms/database` (same pattern as `seed-process-definitions.ts`)
- `tenantId` = IAM `ClientEntity.id` (from hardcoded constants)
- `createdBy` = IAM `UserEntity.id` of the relevant demo user (not `'system-seed'`)
- For hospital assets: set `customAttributes: { aemEligible: true, aemCategory: 'high_risk', isLifeSupport: true }` via JSONB
- Topology nodes: use `TopologyNodeEntity` with `parentId` chain
- CalibrationScheduleEntity for pharma + hospital instruments
- BatchEntity + batch-asset-link for pharma
- All records tagged with `isSampleData: true` (as any) for cleanup support

### Existing files to reference (do NOT modify)
- `D:\Personal\my-start-up\aiagentechx-iam\packages\services\iam-service\src\seed.ts` — IAM pattern
- `D:\Personal\my-start-up\aiagentechx-mms\apps\api\scripts\seed-process-definitions.ts` — MMS pattern
- `D:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-sample-data.service.ts` — MMS asset creation pattern

### Entities to use in MMS seed
| Entity | Import from |
|--------|-------------|
| AppDataSource | `@aiagentechx-mms/database` |
| SiteEntity | `libs/database/src/entities/site.entity` |
| TopologyNodeEntity | `libs/database/src/entities/topology-node.entity` |
| AssetEntity | `libs/database/src/entities/asset.entity` (AssetCategoryEntity too) |
| MaintenanceScheduleEntity | `libs/database/src/entities/pm-schedule.entity` |
| WorkOrderEntity, WorkOrderAssetEntity | `libs/database/src/entities/work-order.entity` |
| CalibrationScheduleEntity | `libs/database/src/entities/calibration-schedule.entity` |
| BatchEntity, BatchAssetLinkEntity | `libs/database/src/entities/batch.entity` + `batch-asset-link.entity` |
| IncidentEntity | `libs/database/src/entities/incident.entity` |

---

## Verification

1. **Run IAM seed:** `npx ts-node ... src/seed-demo-industries.ts` → should print 3 × "Client, Unit, Users seeded"
2. **Login test:** Go to IAM login → email `rajesh.kumar@demo-pharma.com` / `Demo@Pharma1!` → JWT issued with `tenant_id: 11100001-...`
3. **Run MMS seed:** `npx ts-node ... apps/api/scripts/seed-demo-industries.ts` → should print asset/PM/WO counts per industry
4. **MMS demo check:** Login with pharma user → Assets page shows 12 pharma machines → PM Schedules shows 5 → Work Orders shows 4 → Line Clearance shows batch TAB-2026-0052 in_clearance
5. **Idempotency test:** Re-run both seeds → no duplicates, no errors
