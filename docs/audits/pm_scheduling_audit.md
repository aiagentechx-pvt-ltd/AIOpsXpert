# PM Scheduling Feature Audit — All 23 Categories

> **Snapshot from May 2026.** Kept for reference; it does not describe the current status. For that, see [FEATURES.md](../../FEATURES.md) and the open issues.

> **Audit Date:** 2026-05-10  
> **Source:** Codebase scan of `libs/domain`, `libs/workflow`, `libs/preventive-maintenance`, `libs/database`, `libs/assignment`, `apps/api`

---

## Overall Score

| Metric | Value |
|---|---|
| **Categories Assessed** | 23 |
| **Fully Implemented** | 0 |
| **Partially Built (has code)** | 9 |
| **Domain Models Only** | 5 |
| **Not Started** | 9 |
| **Overall Readiness** | **~15%** |

> [!CAUTION]
> Your PM Scheduling system is in **early scaffold stage**. You have a thin `MaintenanceSchedule` domain model with basic time-based due date calculation, a CRUD API, and an hourly cron job. But ~80% of the 23 feature categories have zero implementation.

---

## Category-by-Category Audit

### Legend
- ✅ Implemented & working
- 🔧 Partial code exists
- 📋 Domain model only (no logic/API)
- ❌ Not started at all

---

### 1. PM Master Management

| Feature | Status | Evidence |
|---|---|---|
| PM template creation | 🔧 | `MaintenanceSchedule` model exists — but it's a **schedule**, not a PM master/template. Missing: `name`, `description`, `code`, `category`, `department`, `riskClassification`, `criticalityLevel` |
| PM categories (Electrical, Mechanical, HVAC, Calibration, Safety, Facility) | ❌ | No PM category enum or entity |
| PM code/number generation | ❌ | No auto-numbering logic |
| PM description | ❌ | `MaintenanceSchedule` has no `description` field |
| SOP/Procedure attachment | 📋 | `Procedure` domain model exists but NOT linked to PM schedules |
| Checklist attachment | 🔧 | `checklistTemplateId` FK exists on `MaintenanceSchedule` ✅ |
| Risk classification | ❌ | No field |
| Criticality level | 🔧 | `priorityOverride` exists (Low/Med/High/Critical) — partial match |
| Department tagging | ❌ | No department field |
| Plant/location mapping | ❌ | No `siteId` on `MaintenanceSchedule` — only `assetId` |
| Asset/equipment mapping | ✅ | `assetId` field exists |
| Multiple asset support | ❌ | Single `assetId` only — no multi-asset PM |
| Asset hierarchy (parent-child) | 📋 | `HierarchyEngine` exists in `libs/workflow` but not connected to PM |
| Skill requirement tagging | ❌ | No skill link on PM schedule |
| Technician/group assignment | ❌ | No assigned worker/pool on PM schedule |
| Vendor/contractor assignment | ❌ | No vendor link on PM schedule |
| Estimated duration | ❌ | No `estimatedDuration` field |
| Required manpower | ❌ | Not modeled |
| Safety/LOTO instructions | 📋 | LOTO exists on `WoTask` (task level), not on PM template |
| Permit requirements | ❌ | Not modeled |
| Attachments/documents | ❌ | No attachment support on PM |
| Versioning / Revision history | ❌ | No version field on `MaintenanceSchedule` |
| Draft/Active/Inactive states | 🔧 | Only `isActive` boolean — no draft/inactive state machine |

**Verdict: ~15% built.** You have a minimal schedule entity, not a PM master template.

---

### 2. Time-Based Scheduling

| Feature | Status | Evidence |
|---|---|---|
| `IntervalType` enum | ✅ | `Days`, `Hours`, `Cycles`, `UsageCount`, `OdometerKm`, `OdometerMiles`, `RuntimeHours` |
| Daily frequency | ✅ | Via `IntervalType.Days` + `intervalValue` |
| Weekly/Monthly/Quarterly/Yearly | ❌ | Only raw day-count. No `weekly`, `monthly`, `quarterly` logic |
| Custom interval (every X days) | ✅ | `intervalValue` field |
| Specific weekdays | ❌ | Not modeled |
| Specific month dates / Last Friday / First Monday | ❌ | Not modeled |
| Fiscal calendar scheduling | ❌ | Not modeled |
| Holiday-aware scheduling | 📋 | `PmScheduleEngine.calculateNextDueDate` accepts `calendar` + `holidays` params but has `// TODO: Adjust based on business calendar` — **not implemented** |
| Shift-aware scheduling | ❌ | Not connected to shifts |
| Factory/Shutdown calendar | 📋 | `BusinessCalendar` + `Holiday` domain models exist but NOT used in PM engine |
| Blackout periods | ❌ | Not modeled |
| Maintenance windows | ❌ | Not modeled |

**Verdict: ~20% built.** Basic day-interval works. All advanced recurrence is missing.

---

### 3. Meter/Usage-Based PM

| Feature | Status | Evidence |
|---|---|---|
| Meter types in enum | ✅ | `RuntimeHours`, `OdometerKm`, `OdometerMiles`, `Cycles`, `UsageCount` in `IntervalType` |
| Fields for meter tracking | ✅ | `lastExecutedOdometer`, `lastExecutedRuntimeHours`, `nextDueOdometer`, `nextDueRuntimeHours` on entity |
| Actual meter-based trigger logic | ❌ | `PmScheduleEngine.calculateNextDueDate` only handles `IntervalType.Days` — all other cases fall through to `default` (day addition) |
| Manual meter entry API | ❌ | No endpoint |
| IoT/PLC meter integration | ❌ | Not built |
| Dual trigger (whichever comes first) | ❌ | Not implemented |
| Predictive remaining life | ❌ | Not implemented |

**Verdict: ~15% built.** Data model supports meters but zero logic executes on them.

---

### 4. Condition-Based Maintenance (CBM)

| Feature | Status | Evidence |
|---|---|---|
| Vibration/Temp/Oil/Noise inputs | ❌ | No sensor data model |
| Threshold-based PM generation | ❌ | Not built |
| SCADA/sensor alerts | ❌ | Integration protocol supports MQTT but no CBM connector |
| AI anomaly trigger | ❌ | Post-core roadmap |
| Remaining Useful Life (RUL) | ❌ | Not built |

**Verdict: 0% built.**

---

### 5. PM → Work Order Engine

| Feature | Status | Evidence |
|---|---|---|
| Auto WO creation from PM | ✅ | `PmScheduleEngine.createWorkOrderFromSchedule()` + `PmService.generateWorkOrder()` |
| Cron-based auto generation | ✅ | `PmCronService` runs `@Cron(EVERY_HOUR)` |
| Manual trigger endpoint | ✅ | `POST /pm/schedules/:id/generate` |
| Bulk WO generation | 🔧 | `runAutoGeneration()` loops through due schedules — basic batch |
| Forecast WO generation | ❌ | Not built |
| Auto assignment | ❌ | Generated WO is `Created` status — no auto-assignment integration |
| Priority inheritance | 🔧 | `priorityOverride` from schedule → WO |
| SLA assignment | ❌ | Not connected to SLA policy |
| Escalation matrix link | ❌ | Not connected |
| Auto due-date calculation | 🔧 | `nextDueDate` recalculated after generation |
| WO batching / Route-based grouping | ❌ | Not built |
| WO Status Flow | ✅ | Full status machine: Created→Assigned→InProgress→Paused→Completed→Approved→Cancelled→Reopened |

**Verdict: ~35% built.** Basic auto-create works. No assignment integration, no forecasting, no batching.

---

### 6. Manpower & Resource Scheduling

| Feature | Status | Evidence |
|---|---|---|
| Technician availability calendar | 📋 | `WorkerSession` domain model exists (status, shift times) but not wired to real data |
| Shift planning | 🔧 | `ShiftHandoverEngine` handles auto-pause on checkout — but no shift calendar UI |
| Skill matrix validation | 📋 | `Skill`, `UserSkill`, `AssetCategorySkillRequirement` domain models exist |
| Workload balancing | 🔧 | `AssignmentEngine` has load scoring logic |
| Capacity planning | ❌ | Not built |
| Crew scheduling | ❌ | Not built |
| Multi-technician assignment | ❌ | Single assignee per task |
| Overtime calculation | ❌ | Not built |
| Conflict detection | ❌ | Not built |
| Leave integration | ❌ | Not built |

**Verdict: ~15% built.** Domain models exist, assignment engine has load scoring, but nothing is production-wired.

---

### 7. PM + Inventory Integration

| Feature | Status | Evidence |
|---|---|---|
| BOM linkage | ❌ | No Bill of Materials model |
| Auto reserve spare parts | ❌ | Not built |
| Spare forecasting | ❌ | Not built |
| Reorder trigger | 📋 | `SparePart` has `reorderPoint` field — event logic not implemented |
| Min stock validation | 📋 | `minStock` field exists — no enforcement logic |
| Tool requirement mapping | ❌ | Not built |
| Consumable tracking | ❌ | Not built |
| Kit generation | ❌ | Not built |

**Verdict: ~5% built.** Spare part models exist but zero PM-to-inventory integration.

---

### 8. Compliance Features

| Feature | Status | Evidence |
|---|---|---|
| GMP compliance | 📋 | Audit + E-Signature engines exist — in-memory only |
| ISO maintenance logs | ❌ | Not built |
| FDA audit logs | 📋 | `AuditLog` model exists — not persisted to DB |
| Calibration compliance | 📋 | Asset has `requiresCalibration`, `calibrationStatus`, `nextCalibrationDate` — no calibration module |
| Equipment certification tracking | ❌ | Not built |
| Digital signatures | 🔧 | `ElectronicSignature` domain model + engine exist |
| eSign workflow | ❌ | No approval workflow with e-sign |
| Audit trail | 🔧 | `AuditLog` calls in service flows — **in-memory only, not persisted** |
| Tamper-proof logs | ❌ | Not built |
| Validation workflows | ❌ | Not built |

**Verdict: ~15% built.** Models and engines exist but nothing persists to database.

---

### 9. Technician Mobile Features

| Feature | Status | Evidence |
|---|---|---|
| Mobile PM execution | 📋 | Mobile app scaffolded, task execution flow exists |
| Offline mode | 🔧 | `EdgeEvent` + `OfflineSyncEngine` + conflict resolution exist |
| QR scan to open PM | 🔧 | QR asset view endpoint exists |
| NFC asset tap | 📋 | `nfcTag` field on Asset — no NFC logic |
| Voice notes | ❌ | Not built |
| Image upload | 🔧 | `photoUrls` on tasks + `completionPhotoUrls` on WO |
| Video upload | ❌ | Not built |
| Checklist completion | 🔧 | Task transition flow (start→pause→complete) works |
| Digital signatures | 📋 | Domain model only |
| GPS capture | 🔧 | `gpsEnabled`, `latitude`, `longitude` on Asset + Site geofencing |
| Time tracking | 🔧 | `startedAt`, `completedAt`, `actualDuration` on tasks |

**Verdict: ~25% built.** Foundation exists but mobile app is incomplete.

---

### 10. Dynamic Checklist System

| Feature | Status | Evidence |
|---|---|---|
| Step-by-step checklist | ✅ | `ChecklistTemplate` → `TaskTemplate` → topological sort → `WoTask` generation |
| Conditional checklist logic | ❌ | Not built |
| Dynamic forms | ❌ | Not built |
| Measurements capture | 🔧 | `measurementValue` + `measurementUnit` on `WoTask` |
| Pass/fail logic | 🔧 | `InspectionItem` has Pass/Fail status |
| Mandatory photo validation | 📋 | `requiresPhoto` on `ProcedureStep` — not enforced in task flow |
| Multi-level inspection | 📋 | `Inspection` + `InspectionItem` models exist |
| Calibration readings | ❌ | No calibration reading model |
| Tolerance validation | ❌ | Not built |

**Verdict: ~20% built.** Basic linear checklist works. No dynamic/conditional logic.

---

### 11. Alerting Engine (Escalation & Notifications)

| Feature | Status | Evidence |
|---|---|---|
| Email | 📋 | `NotificationChannel.Email` enum exists — no sender |
| SMS | 📋 | `NotificationChannel.Sms` enum exists — no sender |
| WhatsApp | 📋 | `NotificationChannel.Whatsapp` enum exists — no sender |
| Push notification | 📋 | `NotificationChannel.Push` enum exists — Firebase planned |
| In-app notification | 🔧 | `Notification` model + TypeORM entity + repository + API scaffolded |
| PM overdue trigger | 🔧 | `PmCronService` finds due schedules — no notification dispatch |
| SLA breach trigger | ✅ | `WorkflowEngine.getSlaAlerts()` at 70/90/100% thresholds |
| Escalation engine | ✅ | `EscalationEngine.evaluate()` with configurable rules |
| Supervisor/Manager/Plant head escalation | 🔧 | `EscalationRule` supports `notify_supervisor`, `notify_plant_manager` actions |

**Verdict: ~25% built.** Alert logic exists but no delivery channel is implemented.

---

### 12. Reliability Engineering Features

| Feature | Status | Evidence |
|---|---|---|
| MTBF | ✅ | `calculateMTBF()` in `libs/reporting` + `DowntimeRepository.calculateReliabilityMetrics()` |
| MTTR | ✅ | `calculateMTTR()` in `libs/reporting` + `WorkflowEngine.getMetrics()` |
| Availability | ✅ | `availabilityPercent` in `DowntimeRepository` |
| OEE linkage | 🔧 | `OeeRecord` domain model + TypeORM entity + repository — no calculation engine |
| Failure trend analysis | ❌ | Not built |
| RCA linkage | ❌ | Not built |
| Failure codes | ❌ | No failure code taxonomy |
| Breakdown correlation | ❌ | Not built |

**Verdict: ~30% built.** Core MTTR/MTBF/Availability calculations exist.

---

### 13. PM Forecasting

| Feature | Status | Evidence |
|---|---|---|
| 30/60/90 day forecast | ❌ | `getCalendarData()` only filters existing schedules by month — no forecast generation |
| Annual maintenance calendar | ❌ | Not built |
| Shutdown planning | ❌ | Not built |
| Budget/Resource/Spare forecasting | ❌ | Not built |
| Seasonal planning | ❌ | Not built |

**Verdict: 0% built.**

---

### 14. Enterprise Scheduling (Multi-Site)

| Feature | Status | Evidence |
|---|---|---|
| Multi-plant support | 🔧 | `Site` entity with `SiteType` enum (factory, office, etc.) + tenant isolation |
| Centralized PM governance | ❌ | Not built |
| Site-specific PM variations | ❌ | PM schedule has no `siteId` |
| Regional holiday support | 🔧 | `Holiday` model per calendar |
| Timezone support | ✅ | `BusinessCalendar.timezone` + `SlaEngine` does timezone math |
| Shared technician pools | 📋 | `Pool` domain model with `locationIds` — not wired |
| Enterprise reporting | 📋 | `libs/reporting` scaffolded — no cross-site queries |

**Verdict: ~15% built.**

---

### 15. Approval Workflow Engine

| Feature | Status | Evidence |
|---|---|---|
| WO approval | ✅ | `WorkflowEngine.approveWorkOrder()` with version check + history |
| PM approval before release | ❌ | Not built |
| Shutdown approval | ❌ | Not built |
| Permit approval | ❌ | Not built |
| Multi-level workflow | ❌ | Single approver only |
| Conditional approvals | ❌ | Not built |
| Auto approvals | ❌ | Not built |

**Verdict: ~10% built.** Only WO-level single approval exists.

---

### 16. PM Dashboards & KPIs

| Feature | Status | Evidence |
|---|---|---|
| PM compliance % | 📋 | Formula defined in `libs/reporting` — no actual query |
| Schedule adherence | ❌ | Not built |
| Overdue PMs | 🔧 | `findDueSchedules()` returns overdue — no dashboard |
| Technician utilization | ❌ | Not built |
| Mean completion time | 🔧 | MTTR calculation exists |
| Cost per asset | ❌ | No cost aggregation |
| Downtime trend | 📋 | `DowntimeRecord` model exists — no trend query |
| Dashboard UI | ❌ | Supervisor dashboard shows **stubbed zero values** |

**Verdict: ~10% built.**

---

### 17. AI-Powered Features

All ❌ — explicitly marked as post-core roadmap.

**Verdict: 0% built.**

---

### 18. Industrial Integration (IoT)

| Feature | Status | Evidence |
|---|---|---|
| MQTT protocol | 🔧 | `IntegrationProtocol.Mqtt` enum exists |
| Integration framework | ✅ | `libs/integration` with connector registry, retry engine, payload mapping |
| MES connector | 🔧 | Sample MES connector implemented |
| SCADA/PLC/OPC-UA/Modbus/SAP/ERP | ❌ | Not built |

**Verdict: ~10% built.** Framework exists, no industrial connectors.

---

### 19. Advanced Scheduling Logic

All ❌ — route optimization, geo-based scheduling, cluster maintenance, dependency-aware scheduling, critical path planning — none built.

**Verdict: 0% built.**

---

### 20. SLA Engine

| Feature | Status | Evidence |
|---|---|---|
| SLA timers | ✅ | `SlaEngine.calculateConsumedSlaMinutes()` with business hours |
| Response/Completion SLA | ✅ | `SlaPolicy` model with `responseTimeMinutes`, `resolutionTimeMinutes` |
| Escalation SLA | ✅ | `EscalationEngine` + threshold alerts at 70/90/100% |
| Asset criticality SLA | 🔧 | `SlaPolicy.assetCategoryId` exists |
| Pause-aware SLA | ✅ | SLA subtracts business-hours pause duration |
| Compliance breach tracking | 🔧 | `slaBreached` flag on tasks |

**Verdict: ~65% built.** This is your strongest PM sub-system.

---

### 21. Security Features

| Feature | Status | Evidence |
|---|---|---|
| RBAC | 🔧 | `RoleType` enum + `buildPrincipal()` + `can()` — not enforced on endpoints |
| ABAC | ❌ | Not built |
| Site-level access | ❌ | Not enforced |
| Audit logs | 🔧 | In-memory only |
| Data retention policies | ❌ | Not built |
| Encryption | ❌ | Not built |

**Verdict: ~10% built.**

---

### 22. Real-World Edge Cases

| Feature | Status | Evidence |
|---|---|---|
| PM skip with approval | ❌ | Not built |
| Deferred maintenance | ❌ | Not built |
| Emergency override | ❌ | Not built |
| Asset under breakdown | ❌ | No PM↔breakdown conflict logic |
| PM merging/splitting | ❌ | Not built |
| Partial completion | ❌ | Not built |
| Auto carry-forward | ❌ | Not built |
| Seasonal PM | ❌ | Not built |
| Parent-child PM propagation | ❌ | Not built |

**Verdict: 0% built.**

---

### 23. SaaS / Multi-Tenant Features

| Feature | Status | Evidence |
|---|---|---|
| Tenant isolation | 🔧 | All models extend `TenantScoped`, repos filter by `tenantId` — but `tenant_demo` hardcoded in cron |
| Configurable workflows | ❌ | No per-tenant PM workflow config |
| Tenant-specific calendars | ✅ | `BusinessCalendar` is tenant-scoped |
| Tenant-specific numbering | ❌ | Not built |
| White labeling | ❌ | Not built |
| Multi-language | ❌ | Not built |
| Multi-currency | 🔧 | `CurrencyMaster`, `ExchangeRate` domain models exist |
| Region-specific compliance | ❌ | Not built |

**Verdict: ~15% built.**

---

### 24. Advanced Engine Features (Requested)

| Feature | Status | Evidence |
|---|---|---|
| Recurrence rule (RRule) engine | ❌ | Uses basic `setDate(getDate() + interval)` logic, no rrule parser |
| Execution history tracking | 🔧 | Base `WorkOrderHistory` exists, but no dedicated PM execution history table |
| Schedule recalculation engine | ❌ | No bulk recalculation logic if a calendar/holiday changes |
| Timezone-safe scheduling | ❌ | PM generation runs in local server time, not tenant/site timezone |
| Holiday-aware recalculation | ❌ | `TODO: Adjust based on business calendar and holidays if needed` left in code |
| Idempotent WO generation | ❌ | `generateWorkOrder()` does not check if a WO already exists for that cycle |
| Shift-based PM generation | ❌ | Not built |
| Tenant timezone handling | ❌ | `pm-cron.service.ts` uses absolute server hours |
| Factory shutdown windows | ❌ | Not built |
| DST-safe recurrence | ❌ | Uses native JS `Date` addition which is notoriously unsafe across DST boundaries |
| Concurrent scheduler nodes | ❌ | No distributed lock or Redis token for `PmCronService` — running multiple API instances will duplicate PMs |
| Scheduler idempotency | ❌ | Missing |
| Retry-safe WO creation | ❌ | DB failure during generation leaves schedule state disconnected from WO |
| Missed PM recovery logic | ❌ | No logic to handle cron downtime or skipped ticks |
| Meter-event deduplication | ❌ | Not built |
| Large-scale forecast generation | ❌ | Not built |

**Verdict: 0% built.** The current engine is a basic, single-node, timezone-agnostic script.

---

## Summary Heatmap

```
Category                              Readiness
─────────────────────────────────────────────────
 1. PM Master Management              ██░░░░░░░░  15%
 2. Time-Based Scheduling             ██░░░░░░░░  20%
 3. Meter/Usage-Based PM              ██░░░░░░░░  15%
 4. Condition-Based (CBM)             ░░░░░░░░░░   0%
 5. PM → Work Order Engine            ████░░░░░░  35%
 6. Manpower & Resource               ██░░░░░░░░  15%
 7. PM + Inventory Integration        █░░░░░░░░░   5%
 8. Compliance Features               ██░░░░░░░░  15%
 9. Mobile Execution                  ███░░░░░░░  25%
10. Dynamic Checklist                 ██░░░░░░░░  20%
11. Alerting Engine                   ███░░░░░░░  25%
12. Reliability Engineering           ███░░░░░░░  30%
13. PM Forecasting                    ░░░░░░░░░░   0%
14. Enterprise Scheduling             ██░░░░░░░░  15%
15. Approval Workflow Engine          █░░░░░░░░░  10%
16. PM Dashboards & KPIs             █░░░░░░░░░  10%
17. AI-Powered Features              ░░░░░░░░░░   0%
18. Industrial Integration (IoT)     █░░░░░░░░░  10%
19. Advanced Scheduling Logic        ░░░░░░░░░░   0%
20. SLA Engine                       ███████░░░  65%
21. Security Features                █░░░░░░░░░  10%
22. Real-World Edge Cases            ░░░░░░░░░░   0%
23. SaaS / Multi-Tenant             ██░░░░░░░░  15%
24. Advanced Engine Features         ░░░░░░░░░░   0%
─────────────────────────────────────────────────
OVERALL PM READINESS                 ██░░░░░░░░  ~14%
```

---

## What Actually Works Today

1. **Create a PM schedule** with a day-interval and link it to an asset + checklist template
2. **Hourly cron** finds due schedules and auto-creates work orders
3. **Manual trigger** to generate a WO from a specific schedule
4. **SLA tracking** with business-hour-aware calculations and pause deduction
5. **Basic escalation** evaluation against configurable rules
6. **MTTR/MTBF/Availability** calculation from downtime records

## What Does NOT Work

- No weekly/monthly/quarterly scheduling — only raw day counts
- No meter-based triggers despite having the fields
- No holiday/calendar awareness in PM engine (TODO in code)
- No multi-asset PM, no PM categories, no PM approval workflow
- No PM forecasting or annual calendar
- No spare parts reservation when PM is generated
- No skill matching when PM auto-assigns
- No mobile PM execution flow
- No PM dashboards or compliance reports
- Zero condition-based or predictive maintenance
- Zero industrial integrations (SCADA/PLC/OPC-UA)

> [!IMPORTANT]
> **Bottom line:** You have a thin PM scheduling skeleton — about **15% of what a competitive CMMS PM module needs**. The SLA engine is your strongest piece (~65%). Everything else needs significant implementation before you can demo PM scheduling to a customer.
