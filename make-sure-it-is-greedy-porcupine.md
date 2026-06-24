# Plan: Healthcare Vertical Extension — Capability-Driven, Manufacturing-Safe

> **Strategic frame (PO + CTO refinement).** A 15-point strategic architecture review surfaced afterward (Operational Knowledge Graph, Operations Command Center, Asset Health Engine, AI Action+Approval, Edge Runtime, Operational Memory, Data Lake, Capability Marketplace, Trust Layer, Multi-Agent AI, etc.). We do **not** pivot to it. We finish the healthcare wedge as planned and **fold in only the three strategic items that uniquely compound with healthcare**: AI Action+Approval Framework, Asset Health Score, Operational Memory. The remaining twelve become a separate `strategic-roadmap.md` (6–18 month horizon) with architectural hooks left in the current build so they slot in cleanly later. See "Strategic Alignment & Defensibility" near the end of this plan.

## Context

We are extending AIAgentechX MMS to compete with **Facilio Healthcare** without disturbing the existing manufacturing path (OEE, India Factory Act, Tally, WhatsApp, Telugu/Hindi, Razorpay/UPI, Calibration, predictive maintenance — all currently shipping for Indian factory / pharma tenants).

The user has confirmed three architectural decisions that shape this plan:

1. **NABH first, US TJC later.** Beachhead is Indian hospital chains (Apollo / Manipal / Fortis) where our regulatory + cost edge is strongest. NABH (National Accreditation Board for Hospitals & Healthcare Providers) is the Indian equivalent of TJC. Same library pattern, same engine.

2. **BMET / HTM are not a new role type, not a new enum, not a new engine.** They are tenant master data — new `Designation` rows + new `Skill` rows + new `AssetCategorySkillRequirement` rows + new `AssignmentRule` rows. The same assignment engine that routes a "needs welding skill" WO to a welder will route a "needs ventilator skill" WO to a BMET tech. **Zero engine changes.**

3. **Capability-driven, not industry-driven.** Replace single `industry_type` discriminator with a `capabilities[]` array per tenant. A pharma tenant can hold `[oee, calibration, fleet, gmp, iot, field_service]`. A multi-specialty hospital can hold `[nabh, medical_equipment, aem, calibration, work_request_portal, rfid, nfc, qr]`. Industry remains a seed-time default, but it is NOT a runtime gate. This unlocks AI-aware feature orchestration: an onboarding assistant can curate the capability set per tenant.

4. **Asset identification is one abstraction, three modalities.** QR (existing) + RFID + NFC must all flow through one port → resolve to an Asset → return active work orders + assignments. No three parallel scan code paths.

Outcome: a healthcare tenant sees TJC/NABH menus and BMET workflows; a manufacturing tenant sees OEE and Factory Act unchanged; a hybrid tenant (e.g. a pharma campus with an on-site clinic) sees both. One binary. One database. Clean dependency direction per [AGENTS.md](d:\Personal\my-start-up\aiagentechx-mms\AGENTS.md).

---

## Architecture Verification (from Explore)

| Claim | Evidence |
|---|---|
| 3-layer role architecture is live | [interfaces.ts:709-716](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts#L709-L716) Designation; [interfaces.ts:309-316](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts#L309-L316) RoleType; [designation.entity.ts:5-21](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\entities\designation.entity.ts#L5-L21) |
| Assignment engine is fully data-driven (no designation strings hardcoded) | [libs/assignment/src/index.ts:95-375](d:\Personal\my-start-up\aiagentechx-mms\libs\assignment\src\index.ts#L95-L375) |
| Asset profile polymorphism (Vehicle, Machine) is the extension mechanism | [extension-profile.entity.ts:4-108](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\entities\extension-profile.entity.ts#L4-L108); [typeorm-profile.repository.ts:8-139](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\repositories\typeorm-profile.repository.ts#L8-L139) |
| Compliance template engine is generic | [india-factory-act-templates.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\preventive-maintenance\src\india-factory-act-templates.ts); seeding gate at [tenant-onboarding.service.ts:97-106](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts#L97-L106) |
| `FeatureFlagEntity` exists but NO guard wires it to controllers | [feature-flag.entity.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\entities\feature-flag.entity.ts); zero `@UseGuards(FeatureFlagGuard)` in any controller |
| `TenantConfig` already has partial capability booleans + `complianceFrameworks: string[]` | [interfaces.ts:1308-1329](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts#L1308-L1329) |
| `IndustryType.Hospital` already exists | [interfaces.ts:171-181](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts#L171-L181) |

**Net: ~95% of the architecture is already in place. Five focused additions.**

---

## Phase 0 — Foundational Operational Architecture (BLOCKING — must ship before Phase 2 onward)

PO+CTO refinement: a second strategic input surfaced ten cross-cutting concerns that fall into three buckets. Bucket A (Topology + Dependency Graph) is **blocking** — retrofitting hierarchy and dependency edges after the asset/WO/calibration data is in production is brutal and we'd lose impact-propagation reasoning forever. Bucket B (Risk, Compliance, SOP, Incident, Reliability, Vendor) is **promotions of existing primitives** — we already have the data; we just need to formalize and surface it. Bucket C (Sovereign AI, Operational Memory) is **already covered** by `libs/ai` BYOK and Phase 8 respectively.

### 0.1 Operational Topology Model — BLOCKING

Today we have a flat `Site` model with `SiteType`. Extend to a full enterprise topology:

```text
Enterprise (Tenant)
 → Site
   → Plant / Hospital     (typed campus)
     → Building
       → Line / Ward / Unit   (operational sub-area)
         → Zone               (room / bay / OR / production cell)
           → Asset
```

- **Domain** — new `libs/domain/src/topology.ts`:
  - `TopologyNode { id, tenantId, parentId?, nodeType: 'enterprise'|'site'|'plant_hospital'|'building'|'line_ward_unit'|'zone', name, code, attributes: JsonObject, isActive }`
  - `TopologyNodeRepository` with `findChildren`, `findAncestors`, `findByType`, `findContainingAsset(assetId)`.
  - **Asset gets `topologyNodeId: string` (Zone-level)** in addition to existing `siteId` (kept for back-compat; populated by trigger from the resolved Zone's site ancestor).
- **Persistence** — single `topology_node` table with `parent_id` self-FK + `materialized_path` (ltree or text) for fast ancestor queries; composite index `(tenant_id, parent_id, node_type)`. New migration `AddTopologyNodes` with backfill: every existing `Site` row mirrored as a `topology_node` of type `'site'`.
- **Manufacturing impact** — `siteId` keeps working. Factories can leave Plant/Building/Line/Zone empty (degenerate hierarchy) and behave exactly as today. New levels are *additive*.
- **Capability** — `CAPABILITY.OPERATIONAL_TOPOLOGY` (default-ON for HEALTHCARE + PHARMA + AUTOMOTIVE + LOGISTICS — anything multi-building).

### 0.2 Asset Dependency Graph — BLOCKING

Captures *interconnected operational systems* — the cascade reasoning ("Chiller failure → OT humidity → MRI shutdown → 4 surgeries postponed") that distinguishes operational intelligence from a ticket tracker.

- **Domain** — new `libs/domain/src/asset-dependency.ts`:
  - `AssetDependency { id, tenantId, sourceAssetId, dependentAssetId, dependencyType: 'power'|'cooling'|'air'|'water'|'gas'|'data'|'process'|'shared_sla', criticality: 'hard'|'soft', notes }`
  - Pure engine `libs/asset-dependency/src/cascade.engine.ts`:
    - `computeDownstreamImpact(sourceAssetId, deps): AssetImpactGraph` — BFS over `dependencies` graph, returns affected assets + propagation depth + critical-path
    - `findUpstreamRisks(assetId, deps)` — inverse query for RCA
- **Persistence** — `asset_dependency` table with `(tenant_id, source_asset_id)` + `(tenant_id, dependent_asset_id)` indexes; new migration `AddAssetDependencies`.
- **API** — `GET /assets/:id/impact?direction=downstream|upstream` — returns affected assets with criticality + propagation depth.
- **Wiring** — Phase 4 incident command + Phase 7 risk engine + Phase 6 AI suggestions all consume the cascade engine.
- **Capability** — `CAPABILITY.DEPENDENCY_GRAPH` (default-ON for HEALTHCARE + PHARMA; opt-in for AUTOMOTIVE).

### 0.3 Promotions (no new entities — formalize what exists)

These six items in the strategic input are promotions of existing primitives. We surface them properly without rebuilding.

| Strategic Input | Existing Primitive | Promotion Plan |
|---|---|---|
| #3 Operational Risk Engine | `libs/predictive` anomaly + Phase 7 Asset Health Score | Extend Phase 7 from single 0..100 health score to **multi-dimensional risk vector**: `patientSafetyRisk`, `productionRisk`, `contaminationRisk`, `downtimeRisk`, `slaRisk`, `complianceRisk` — each 0..100 with named components. Same engine, richer output. |
| #4 Compliance Evidence Graph | Phase 5 NABH Audit Pack + `AuditLog` + `ElectronicSignature` | Phase 5 IS this. Rename internally; expose `GET /compliance/evidence?framework=NABH&assetId=X` returning the graph (PM history → calibration → downtime → e-signatures → procedures → notes). The "graph" here is a JSON tree, not a graph DB — defer Neo4j until volume justifies. |
| #5 SOP Intelligence | `libs/procedures` (Procedure + ProcedureStep) + Phase 8 AssetNote | Extend `Procedure` with `deviationCount`, `lastDeviationAt`, `linkedCapaIds` (CAPA = Corrective And Preventive Action). New `ProcedureDeviation` entity captures "step skipped / value out of range" events from execution. Phase 6 AI suggestions consume deviations as context. |
| #6 Incident Command Layer | `EscalationRule` + `EscalationEngine` + `EscalationCronService` | Promote escalation into a proper **incident state machine**: `triggered → acknowledged → dispatched → contained → resolved → reviewed` with assigned commander, stakeholder notifications, and post-incident review. Reuse existing `WorkOrder` + `Escalation` machinery; new `Incident` aggregate composes them. |
| #7 Reliability KPIs as DNA | MTTR/MTBF in `OeeRecord` + `DowntimeRecord` + `WorkOrderRepository` | Surface `assetReliability: { mttr, mtbf, uptime, failureRecurrenceRate, lifecycleCost }` on every asset detail page + dashboard. New `libs/reliability/src/reliability.engine.ts` (pure) computes these from existing data. Consumed by Phase 7 Risk Engine as one of the risk components. |
| #8 Vendor Reliability Intelligence | Existing `Vendor` + `ServiceContract` + vendor performance scorecard | Extend scorecard with: average response time per criticality tier, failure-attribution rate (work orders that recur within 30 days of vendor close), AMC compliance %, calibration certificate timeliness. Pure extension to `vendor-performance.service.ts`. |

### 0.4 Already Covered (acknowledge in plan)

- **#9 Sovereign AI / Air-Gapped** — `libs/ai` `LlmRouter` already supports 7 providers including self-hosted OpenAI-compatible endpoints; per-tenant encrypted credentials via envelope encryption; SSRF allow-list. Add a `CAPABILITY.SOVEREIGN_AI` flag and a `tenantConfig.airGappedMode: boolean` that disables outbound channels (no WhatsApp, no public LLM, no Slack) — purely a capability + config addition, no engine work.
- **#10 Operational Memory** — Phase 8 `AssetNote` covers technician resolutions, workarounds, vendor tips, escalation history. Extend with `linkedIncidentId` (Phase 4 incident command) and `linkedDeviationId` (item #5 promotion above) to compose with the other layers.

### 0.5 New Capability Tokens

Add to `libs/domain/src/capabilities.ts`:

- `OPERATIONAL_TOPOLOGY` — default-ON for HEALTHCARE/PHARMA/AUTOMOTIVE/LOGISTICS
- `DEPENDENCY_GRAPH` — default-ON for HEALTHCARE/PHARMA, opt-in elsewhere
- `INCIDENT_COMMAND` — default-ON for HEALTHCARE/PHARMA, opt-in elsewhere
- `COMPLIANCE_EVIDENCE_GRAPH` — default-ON for HEALTHCARE/PHARMA/FOOD_PROCESSING
- `SOP_INTELLIGENCE` — default-ON everywhere
- `VENDOR_INTELLIGENCE` — default-ON everywhere
- `RELIABILITY_DNA` — default-ON everywhere
- `SOVEREIGN_AI` — opt-in per tenant (typically large enterprise + government)
- `AI_GOVERNANCE` — default-ON for HEALTHCARE/PHARMA/FOOD_PROCESSING

### 0.6 Sequencing Implication

Phase 0 ships **before** Phase 2 onward. Approximate order:

1. **0.1 + 0.2 + 0.5** — topology nodes, dependency edges, capability tokens. ~3 days.
2. Then Phase 2 (unified scan now resolves to a Zone, not just an Asset).
3. Then Phases 3.1 / 3.4 / 3.5 / 3.6 (healthcare seeding — Zones, BMET designations, calibration templates seeded per hospital topology).
4. Then Phase 3.3 (MedicalEquipmentProfile).
5. Then Phase 4 / 4b (AEM scheduling + Incident Command on top of escalation).
6. Then Phase 5 (NABH Audit Pack = Compliance Evidence Graph).
7. Then Phases 6 / 7 (AI Approval + multi-dim Risk Engine extending Asset Health).
8. Then Phase 8 (Operational Memory, with SOP deviation hooks).

This sequence guarantees zero retrofits. Manufacturing tenants stay on the degenerate single-Site topology and see no behavior change unless they opt-in.

---

## Phase 1 — Capability Framework (foundation)  — **SHIPPED**

This is the only cross-cutting change. Everything else is additive. Implementation status:

- ✅ `libs/domain/src/capabilities.ts` — `CAPABILITY` const, `INDUSTRY_DEFAULT_CAPABILITIES`, `resolveCapabilities`, `capabilitiesFromLegacyFlags`, `deriveLegacyFlags`, `hasCapability`, `isKnownCapability`
- ✅ `TenantConfig.capabilities: string[]` added in domain interfaces and TypeORM entity
- ✅ TypeORM migration `1717500000000-AddTenantCapabilities` — adds column + backfill from legacy booleans + industry-default top-up + country (IN) channel append + GIN index
- ✅ `apps/api/src/common/decorators/requires-capability.decorator.ts`
- ✅ `apps/api/src/common/guards/feature-flag.guard.ts` — global APP_GUARD wired in `app.module.ts`
- ✅ `CapabilityDisabledError` mapped to 404 in global exception filter (hide vs. probe)
- ✅ `OeeController` decorated with `@RequiresCapability(CAPABILITY.OEE)`
- ✅ `GET /settings/capabilities` endpoint added to `SettingsController`
- ✅ Web sidebar uses `useCapabilities()` hook to filter menu items by capability
- ✅ `libs/domain/src/capabilities.spec.ts` — resolver, manufacturing-isolation, hospital-isolation, hybrid-tenant, legacy bridge round-trip tests
- ✅ `tsconfig.base.json` — `@aiagentechx-mms/healthcare-compliance` path alias registered

### 1.1 Promote `capabilities` to first-class tenant data

- **Domain change** — extend [TenantConfig](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts#L1308-L1329) with `capabilities: string[]`. Keep existing booleans (`enableOee`, `enableCalibration`, `enableLoto`, `enableOfflineMode`, `enforceGpsGeofence`) as **read-only convenience getters** computed from `capabilities`. Existing callers keep working.
- **Capability registry** — new pure module `libs/domain/src/capabilities.ts` exporting:
  - `CAPABILITY` const-object: `OEE`, `CALIBRATION`, `LOTO`, `FLEET`, `OFFLINE_MODE`, `GPS_GEOFENCE`, `INDIA_REGULATORY`, `NABH`, `TJC`, `MEDICAL_EQUIPMENT`, `AEM`, `RFID_SCAN`, `NFC_SCAN`, `WORK_REQUEST_PORTAL`, `GMP`, `FIELD_SERVICE`, `IOT`, `PREDICTIVE`, etc.
  - `INDUSTRY_DEFAULT_CAPABILITIES: Record<IndustryType, string[]>` — the seed-time default sets.
  - `resolveCapabilities(industry, overrides?)` pure function.
- **Migration** — add column `capabilities jsonb DEFAULT '[]'` to `tenant_configs`. Backfill from existing booleans (e.g. `enable_oee=true` → push `'oee'`). One TypeORM migration in `libs/database/src/migrations/`.

### 1.2 Wire `FeatureFlagGuard`

Currently the `FeatureFlagEntity` table is populated but no controller reads it. We add the missing piece.

- **New file** [apps/api/src/common/guards/feature-flag.guard.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\common\guards\feature-flag.guard.ts) — Nest `CanActivate` guard, reads `Reflect.getMetadata('capability', handler)`, resolves tenant from `TenantContext`, returns true if `tenantConfig.capabilities.includes(capability)` OR (legacy) feature flag is on.
- **New decorator** `@RequiresCapability('manufacturing.oee')` — sugar over `SetMetadata`.
- **Decorate manufacturing-only controllers**:
  - `apps/api/src/modules/oee/*.controller.ts` → `@RequiresCapability(CAPABILITY.OEE)`
  - any India-specific endpoints (PESO/CPCB views) → `@RequiresCapability(CAPABILITY.INDIA_REGULATORY)`
- **Decorate new healthcare controllers** as they are built → `@RequiresCapability(CAPABILITY.NABH)`, `@RequiresCapability(CAPABILITY.MEDICAL_EQUIPMENT)`, `@RequiresCapability(CAPABILITY.AEM)`.
- **Failure mode** — guard throws `CapabilityDisabledError` (new pure domain error in `libs/domain/src/errors`); global exception filter maps it to `404 Not Found` (we hide rather than 403, so menus don't probe).
- **Existing manufacturing tenants behavior** — backfill migration ensures `capabilities` includes `oee`, `calibration`, etc. as appropriate. **Zero regression.**

### 1.3 Menu / module gating endpoint

- **New endpoint** `GET /settings/capabilities` in `apps/api/src/modules/settings/` returns the tenant's resolved capability set.
- **Web** — [apps/web/src/components/AppLayout.tsx](d:\Personal\my-start-up\aiagentechx-mms\apps\web\src\components\AppLayout.tsx) (or wherever the nav lives) filters menu items by capability.
- **Mobile** — [apps/mobile](d:\Personal\my-start-up\aiagentechx-mms\apps\mobile) navigator does the same.

### 1.4 AI-aware orchestration hook (forward-compatible)

- The onboarding wizard ([apps/web/src/components/OnboardingWizard.tsx](d:\Personal\my-start-up\aiagentechx-mms\apps\web\src\components\OnboardingWizard.tsx)) adds an optional "Capability Suggestion" step: a single `LlmRouter` call (already in `libs/ai`) takes tenant size + industry + region and returns a recommended capability list. Stub now, productionize when MCP server lands.

---

## Phase 2 — Unified Asset Identification (QR + RFID + NFC)

### 2.1 Domain port

- **New domain interface** `libs/domain/src/asset-identification.ts`:
  ```ts
  interface AssetScanEvent {
    modality: 'qr' | 'rfid' | 'nfc' | 'barcode';
    code: string;
    scannedBy: string;
    scannedAt: Date;
    deviceId?: string;
    gpsCoords?: GpsCoordinates;
  }
  interface AssetIdentificationService {
    resolveScan(event: AssetScanEvent, tenantId: string): Promise<AssetScanResolution>;
  }
  ```
- **Asset table additions** — extend `MedicalEquipmentProfile` (see 3.3) with `rfidTag: string?` and `nfcTag: string?`. Base Asset already has `qrCode` and `nfcTag` (verified at [interfaces.ts:484-519](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts#L484-L519)).

### 2.2 Implementation

- **New application service** `apps/api/src/modules/assets/asset-identification.service.ts` — resolves any modality to an Asset via repository lookups in order: `qrCode` → `rfidTag` → `nfcTag` → `serialNumber`. Returns same envelope as existing QR endpoint.
- **Refactor existing QR endpoint** to call the new service (one-line change). Old route preserved.
- **New endpoint** `POST /assets/scan` accepts `AssetScanEvent`. Behind `@RequiresCapability(CAPABILITY.RFID_SCAN | CAPABILITY.NFC_SCAN | CAPABILITY.QR)` — guard supports OR via array.

### 2.3 Mobile

- **New module** `apps/mobile/src/features/asset-scan/` consolidating scanning:
  - QR — keep existing [QrScannerScreen.tsx](d:\Personal\my-start-up\aiagentechx-mms\apps\mobile\src\features\qr\QrScannerScreen.tsx); refactor to dispatch through unified `AssetScanService`.
  - NFC — new `NfcScannerScreen.tsx` using `react-native-nfc-manager` (Android + iOS, no extra hardware).
  - RFID — `RfidScannerScreen.tsx` initially Bluetooth-paired reader abstraction; ship vendor-stubbed (e.g. Zebra RFD40 SDK behind an interface). Hardware-specific adapter lives in `libs/integration/src/rfid/`.
- **Asset Identification chooser** — single UI `ScanAsset` screen with three tabs (QR / NFC / RFID) routed off capabilities.

### 2.4 Web

- Mostly N/A for mobile-first scanning. Admin Asset edit page gains `rfidTag` + `nfcTag` text fields under MedicalEquipmentProfile when that profile is selected.

---

## Phase 3 — Healthcare Vertical Seeding

### 3.1 New library `libs/healthcare-compliance` (pure, framework-free)

Mirrors the [india-factory-act-templates.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\preventive-maintenance\src\india-factory-act-templates.ts) pattern exactly. No NestJS, no TypeORM, no IO. Output: `ChecklistTemplate` + `TaskTemplate` domain objects.

- `instantiateNabhTemplates(tenantId)` — Indian hospital accreditation:
  - AAC (Access, Assessment and Continuity of Care) — patient flow audit checklist
  - COP (Care of Patients) — critical equipment readiness (ventilators, defibrillators, monitors) monthly
  - MOM (Management of Medication) — pharmacy refrigeration + cold chain logs daily
  - HIC (Hospital Infection Control) — sterilizer + autoclave validation weekly
  - FMS (Facility Management & Safety) — fire systems quarterly; medical gas pipeline monthly; backup generator weekly
  - Each task carries `notes: "NABH §<chapter>"` for the audit trail.
- `instantiateTjcTemplates(tenantId)` — **Phase 2 deferred**, same pattern.
- `instantiateNablTemplates(tenantId)` — Phase 2, for accredited diagnostic labs.

**Path alias** — register `@aiagentechx-mms/healthcare-compliance` in `tsconfig.base.json`.

### 3.2 Seed pipeline change

- **File** [tenant-onboarding.service.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts) — extend `seedTenant(tenantId, industry)`:
  - Resolve capabilities via `resolveCapabilities(industry)`.
  - For each capability, call its registered seed module:
    - `CAPABILITY.INDIA_REGULATORY` + `country === 'IN'` → existing `instantiateIndiaTemplates()` (untouched).
    - `CAPABILITY.NABH` + `country === 'IN'` → new `instantiateNabhTemplates()`.
    - `CAPABILITY.MEDICAL_EQUIPMENT` → `seedHealthcareDesignations()` + `seedHealthcareSkills()` + `seedMedicalAssetCategoriesAndRequirements()` + `seedMedicalAssignmentRules()`.
  - Existing `seedPharma()` / `seedAutomotive()` / `seedGeneral()` paths stay intact (no behavior change).

### 3.3 `MedicalEquipmentProfile`

Follow the existing extension-profile pattern exactly. **No change to base `Asset` table.**

- **Entity** — add `MedicalEquipmentProfileEntity` to [extension-profile.entity.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\entities\extension-profile.entity.ts):
  ```
  manufacturer, modality, fdaUdiCode (nullable), rfidTag (nullable, indexed),
  nfcTag (nullable, indexed), riskClass ('I'|'II'|'III'), aemEligible (bool),
  lastCalibrationDate, lastPmDate, hospitalDepartment, isLifeSupport (bool)
  ```
- **Domain** — add `MedicalEquipmentProfile` interface in `libs/domain/src/interfaces.ts`.
- **Repository** — extend `ExtensionProfileRepository` in [libs/domain/src/asset.repository.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\asset.repository.ts) with `findMedicalEquipmentProfileByAssetId()` + `saveMedicalEquipmentProfile()`.
- **Impl** — extend [typeorm-profile.repository.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\repositories\typeorm-profile.repository.ts) constructor; register in `app.module.ts` factory.
- **Migration** — new TypeORM migration `AddMedicalEquipmentProfileTable`.

### 3.4 Designations, Skills, AssetCategories, AssignmentRules

All purely data, seeded in `tenant-onboarding.service.ts`.

**Designations to seed** (tenant-scoped, `defaultRoleTypes` map to IAM role types):
| Code | Name | Tier | Default Role Types |
|---|---|---|---|
| `HC-BMET` | Biomedical Equipment Technician | Field | `[executor]` |
| `HC-BMET-SR` | Senior BMET | Senior | `[executor, raiser]` |
| `HC-HTM-MGR` | HTM Manager | Management | `[planner, approver, viewer]` |
| `HC-CLIN-ENG` | Clinical Engineer | Senior | `[executor, raiser, planner]` |
| `HC-FAC-ENG` | Healthcare Facilities Engineer | Field | `[executor]` |
| `HC-INFCTRL` | Infection Control Liaison | Senior | `[raiser, approver]` |

**Skills to seed** (category `certification` or `technical`):

- `SK-VENT` Ventilator Servicing
- `SK-PMON` Patient Monitor Servicing
- `SK-INFP` Infusion Pump Calibration
- `SK-ECMO` ECMO Servicing
- `SK-DEFI` Defibrillator Testing
- `SK-ANES` Anesthesia Machine Servicing
- `SK-IMG-MRI` MRI Preventive Maintenance
- `SK-IMG-CT` CT Preventive Maintenance
- `SK-IMG-USG` Ultrasound Servicing & Probe Care
- `SK-IMG-XRAY` X-Ray Tube + Generator Servicing
- `SK-ECG` ECG / EKG Servicing & Calibration
- `SK-LAB` Lab Analyser Servicing
- `SK-STERIL` Sterilizer / Autoclave Validation
- `SK-FDA-UDI` FDA UDI Audit
- `SK-NABH-AUDIT` NABH Compliance Audit
- `SK-AEM` AEM Risk Assessment
- `SK-RADIATION-SAFETY` Radiation Safety (AERB / BARC India, NRC US) — gates X-Ray / CT / MRI work

**Asset categories to seed** (`industryType=Hospital`, default criticality, paired with mandatory skill):

| Category | Criticality | Mandatory Skill | Optional Skills |
|---|---|---|---|
| Ventilator | Critical | `SK-VENT` | `SK-PMON` |
| Patient Monitor | High | `SK-PMON` | — |
| Infusion Pump | High | `SK-INFP` | — |
| ECMO | Critical | `SK-ECMO` | `SK-VENT`, `SK-PMON` |
| Defibrillator | Critical | `SK-DEFI` | `SK-ECG` |
| Anesthesia Machine | Critical | `SK-ANES` | `SK-VENT` |
| MRI | High | `SK-IMG-MRI` | `SK-RADIATION-SAFETY` |
| CT Scanner | High | `SK-IMG-CT` | `SK-RADIATION-SAFETY` |
| Ultrasound | Medium | `SK-IMG-USG` | — |
| X-Ray Machine | High | `SK-IMG-XRAY` | `SK-RADIATION-SAFETY` |
| ECG / EKG | Medium | `SK-ECG` | `SK-PMON` |
| Lab Analyser | Medium | `SK-LAB` | — |
| Sterilizer / Autoclave | High | `SK-STERIL` | — |
| Surgical Light | Medium | — | — |
| Surgical Table | Medium | — | — |
| Hospital HVAC — Isolation Room | Critical | — | — |
| Medical Gas Pipeline | Critical | — | — |
| Pharmacy Refrigerator | Critical | — | `SK-NABH-AUDIT` |

**AssetCategorySkillRequirement** — link each category to one mandatory skill at proficiency ≥ 3 per the table above; optional skills (italic column) at proficiency ≥ 2.

### 3.5 Calibration Schedules per Medical Asset Category — *answers "are services + calibrations covered?"*

**Calibration infrastructure already exists** ([libs/calibration](d:\Personal\my-start-up\aiagentechx-mms\libs\calibration\src) + `CalibrationScheduleRepository` + `CalibrationRecordRepository` + `CalibrationCertificateRepository` + `enableCalibration` flag, all wired into tenant onboarding). The Hospital industry default already includes `CAPABILITY.CALIBRATION` per [capabilities.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\capabilities.ts), so the calibration module activates automatically. No new calibration engine code required.

What this plan **adds** is the seed data: standard calibration schedule templates per medical asset category, auto-seeded for Hospital tenants. Each schedule routes to a worker with the matching `SK-*` skill via the assignment rules above. Both **services** (PM via `MaintenanceSchedule` + checklist) and **calibrations** (via `CalibrationSchedule`) flow through the existing work order lifecycle, so close-out evidence, audit trail, e-signatures, and the NABH audit pack (Phase 5) pick them up automatically.

| Equipment Category | Calibration Type | Interval | Standard / Reference | Routes to Skill |
|---|---|---|---|---|
| Ventilator | Oxygen sensor + flow sensor + pressure transducer | 6 months | Manufacturer + AAMI / NABH HIC | `SK-VENT` |
| Patient Monitor | SpO2 module + ECG amplifier + NIBP cuff + temp probe | 12 months | AAMI EC53 / IEC 60601 / NABH COP | `SK-PMON` |
| Infusion Pump | Flow-rate volumetric verification at multiple rates | 12 months | IEC 60601-2-24 / NABH MOM | `SK-INFP` |
| ECMO | Pump flow + oxygenator pressure + sensor calibration | 6 months | Manufacturer + ELSO / NABH COP | `SK-ECMO` |
| Defibrillator | Energy output (Joules) at multiple settings + ECG sense | 3 months (NABH mandate) | AAMI DF80 / NABH COP | `SK-DEFI` |
| Anesthesia Machine | Vaporiser concentration + flow + agent monitor | 12 months | ISO 80601-2-13 / NABH COP | `SK-ANES` |
| MRI | Gradient + RF coil + image uniformity + SNR (phantom) | 12 months (daily QA by tech) | ACR / AERB | `SK-IMG-MRI` |
| CT Scanner | kVp + tube output (mAs) + CTDI + slice thickness | 12 months (daily QA) | AERB India / NRC US / NABH | `SK-IMG-CT` |
| Ultrasound | Image quality phantom + probe element check | 6 months | AIUM / IEC 61391 | `SK-IMG-USG` |
| X-Ray Machine | Tube output + collimation + kVp + timer linearity | 12 months + after tube replacement | AERB India / NCRP US | `SK-IMG-XRAY` |
| ECG / EKG | Signal calibration (1mV/10mm) + lead continuity + frequency response | 12 months | AAMI EC11 / NABH COP | `SK-ECG` |
| Lab Analyser | Per-analyte calibration with QC samples | Per manufacturer (often weekly QC + 6-monthly full) | NABL / ISO 15189 | `SK-LAB` |
| Sterilizer / Autoclave | Temperature + pressure + Bowie-Dick + biological indicator | Monthly (BI), 12 months full | EN 285 / NABH HIC | `SK-STERIL` |
| Pharmacy Refrigerator | Temperature mapping + sensor verification | 12 months + continuous monitoring | NABH MOM / WHO PQS | `SK-LAB` or `SK-STERIL` |
| Medical Gas Pipeline | Pressure + purity (O2, N2O, vacuum, medical air) | 12 months | HTM 02-01 / NABH FMS / NFPA 99 | — (Facilities team) |

**Seeding implementation** — extend `seedCalibrationTemplates()` in [tenant-onboarding.service.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts) with a `seedHealthcareCalibrationTemplates()` branch that:

1. Looks up the seeded medical AssetCategoryEntity rows.
2. For each row, creates a `CalibrationSchedule` template (one per row in the table above) using the existing `CalibrationScheduleRepository.save()` API.
3. Sets `assignedSkillId` so the assignment engine routes the recurring calibration WO to a tech with that skill.
4. Idempotent: skips if a schedule with the same `(tenantId, assetCategoryId, calibrationType)` triple already exists.

**Result for the user's question**: yes — all 9 listed equipment categories (MRI, CT, Ultrasound, X-Ray, ECG/EKG, Patient Monitor, Infusion Pump, Defibrillator, Ventilator) get both **service** routing (via Phase 3.4 designations + skills + assignment rules) AND **calibration** scheduling (via Phase 3.5 calibration templates) on day one of a Hospital tenant onboarding. The NABH audit pack (Phase 5) bundles both records per asset.

### 3.6 Active & Approved Asset Master List — admin governance

The user's reference to "Active and Approved Asset" suggests an admin surface for managing which medical equipment categories are *approved* for use at a hospital (e.g. only FDA / CDSCO / CE-marked devices). To support this without breaking the data-driven category model:

- **Domain extension** — add to `AssetCategory`:
  - `approvalStatus: 'draft' | 'active' | 'restricted' | 'retired'` (default `active`)
  - `regulatoryApprovals: string[]` — FDA UDI, CDSCO India, CE Mark, etc.
  - `approvedBy?: string`, `approvedAt?: Date`
- **API** — `GET /asset-categories?approvalStatus=active` filter (additive); `PATCH /asset-categories/:id/approval` admin-only endpoint.
- **Web** — Settings → "Asset Master List" page with search + filter (mirrors the user's listed UI: "Active and Approved Asset | Search here | MRI machines | CT scanners | …").
- **Asset creation guard** — when creating an `Asset`, reject if its `categoryId` is `restricted` or `retired` for that tenant. Pure domain validation in `libs/workflow`.
- **Manufacturing impact** — fields default benign (`active` + empty regulatory list). Existing manufacturing categories unaffected.

**AssignmentRules** to seed:
- Priority 1 — "Critical Medical Equipment" — conditions `assetCategoryIds: [ventilator, ecmo, defibrillator, anesthesia, medical_gas]`, `workOrderPriorities: [critical]`; strategy `SkillMatch`, `requireAllMandatorySkills: true`, `preferHigherProficiency: true`, `maxConcurrentTasks: 1`, `allowCrossSkill: false`.
- Priority 2 — "Medical Equipment Standard" — same categories without priority filter; strategy `SkillMatch` with `LeastLoaded` tiebreak.
- Existing manufacturing rules untouched. Rule order is per-tenant — no cross-tenant pollution.

---

## Phase 4 — AEM (Alternative Equipment Maintenance)

Hospital regulatory must-have. Risk-based PM rescheduling per TJC/NABH.

- **Domain extension** — add optional fields to [MaintenanceSchedule](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts) (search "MaintenanceSchedule"):
  - `riskScore?: number` (0-100)
  - `aemEligible?: boolean`
  - `aemCategory?: 'high_risk' | 'medium_risk' | 'low_risk' | 'non_critical'`
- **Manufacturing impact** — fields default `undefined`; existing PM service ignores them. Zero behavior change for factories.
- **New pure engine method** in [libs/preventive-maintenance](d:\Personal\my-start-up\aiagentechx-mms\libs\preventive-maintenance\src):
  - `applyAemRiskAdjustment(schedule, history): MaintenanceSchedule` — pure function, returns adjusted recurrence interval. No IO.
- **Application wiring** — `PreventiveMaintenanceService` calls the new method only when `schedule.aemEligible === true`. Behind `@RequiresCapability(CAPABILITY.AEM)`.

---

## Phase 5 — NABH Audit Pack (Reporting)

Joint Commission–style one-click compliance bundle, NABH flavor.

- **New file** `libs/reporting/src/certification.ts`:
  - `composeNabhAuditPack(assetId, dateRange, repos): AuditPackPayload` — pure composition. Bundles PM history + calibration records + downtime + electronic signatures + inspections + procedures into a structured payload. Repos are passed as interfaces (existing repository abstractions). No PDF dependency in this file.
- **New report type** `BUNDLED_AUDIT_PACK` in `ReportDefinition`; orchestrated by [report.service.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\reports\report.service.ts) just like other pre-built reports.
- **Web** — new page `apps/web/src/app/reports/audit-pack/page.tsx` — select asset + date range + accreditation framework (NABH | TJC | NABL) → preview → download.
- **PDF rendering** — deferred decision (Puppeteer vs pdfkit vs react-pdf). Plan ships the JSON payload first; PDF generator is a separate ticket.
- **Behind** `@RequiresCapability(CAPABILITY.NABH)`.

---

## Phase 6 — AI Action + Approval Framework  *(fold-in from strategic review #6)*

**Why now, not later.** Every AI-suggested healthcare action — predictive WO, procedure recommendation, AEM risk re-schedule, contract review — is non-negotiable to gate behind human approval before any hospital CIO signs. Retrofitting governance after AI is operationalized is the classic enterprise-software disaster. Lightweight implementation that compounds: explicit `AiSuggestion` entity + approval workflow + immutable audit hooks. Leverages our existing `libs/ai` `LlmRouter` and `audit-persistence.service.ts`.

- **Domain** — new `libs/domain/src/ai-suggestion.ts`:
  - `AiSuggestion { id, tenantId, suggestionType, sourceModelKey, sourcePromptId, confidence, payload, status: 'proposed' | 'approved' | 'rejected' | 'auto_executed', proposedAt, decidedBy?, decidedAt?, explanation, rollbackPolicy }`
  - `AiSuggestionPolicy { suggestionType, requiresApproval: boolean, minConfidenceForAuto, approverRoleType, expiryMinutes }` — per-tenant rules
  - Domain errors: `AiSuggestionExpiredError`, `AiSuggestionAlreadyDecidedError`
- **Persistence** — `AiSuggestionEntity` + `AiSuggestionPolicyEntity` in `libs/database/src/entities/`; repositories follow existing pattern; new migration `AddAiSuggestionTables`.
- **Engine** — `libs/ai/src/governance/approval-policy.engine.ts` (pure): `evaluatePolicy(suggestion, policy): 'auto_execute' | 'requires_approval' | 'block'`.
- **API** — `apps/api/src/modules/ai-suggestions/`:
  - `POST /ai/suggestions` (internal, called by predictive/procedure/automation services)
  - `GET /ai/suggestions?status=proposed` (planner/approver inbox)
  - `POST /ai/suggestions/:id/approve` and `/reject` (with reason)
  - `GET /ai/suggestions/:id/explanation` (provenance)
  - All gated `@RequiresCapability(CAPABILITY.AI_GOVERNANCE)` (new capability, default-ON for HEALTHCARE/PHARMA).
- **Audit immutability** — `audit-persistence.service.ts` subscribes to `ai.suggestion.*` events; trace fields (`requestId`, `traceId`, `tenantId`, `userId`, `correlationId`) already present in `tenant-ai-usage-log` per [Architecture Verification].
- **Web** — `apps/web/src/app/ai/suggestions/page.tsx` — approval inbox with confidence, source model, payload diff, approve/reject CTA.
- **Wiring change** — Predictive WO auto-trigger (`WorkOrderEventListenerService.onPredictiveRisk`) is rewired to emit an `AiSuggestion` instead of directly creating the WO. The engine evaluates the per-tenant policy; auto-execute only when policy allows.
- **Existing flows untouched** when policy says "no approval required" (default for manufacturing tenants on low-risk suggestions).

### Phase 6 Acceptance Criteria
- A hospital tenant: every predictive WO suggestion lands in the approval inbox; only an `approver` role can convert it to a real WO; audit log shows full provenance.
- A manufacturing tenant with policy `requiresApproval=false` and `minConfidenceForAuto=0.7`: high-confidence suggestions still auto-execute as today; low-confidence ones land in inbox.
- Pure `evaluatePolicy` engine has ≥95% unit-test coverage of policy permutations.

---

## Phase 7 — Asset Health Score Engine  *(fold-in from strategic review #2)*

**Why now, not later.** Facilio's predictive value prop is "asset health visibility." We already have `libs/predictive` (anomaly, drift, root-cause, procedure recommendation). Promoting it to a **first-class, composable, explainable** `AssetHealthScore` per asset is cheap *if done now*, and very hard to retrofit later. The score becomes the executive KPI surface and AI reasoning context for every other strategic item (Command Center, Knowledge Graph) when those land.

- **Domain** — new `libs/domain/src/asset-health.ts`:
  - `AssetHealthScore { assetId, tenantId, score: 0..100, riskBand: 'green'|'yellow'|'amber'|'red', components: AssetHealthComponent[], computedAt, validUntil, modelVersion }`
  - `AssetHealthComponent { name: 'pm_compliance' | 'downtime_frequency' | 'sensor_anomaly' | 'spare_usage' | 'failure_recurrence' | 'calibration_drift' | 'energy_inefficiency' | 'technician_concern', weight, normalizedValue: 0..1, rawValue, explanation }`
  - **Explicit, named, weighted components** — NEVER an opaque ML black box. Per existing memory [[asset_health_score]].
- **Engine** — new `libs/asset-health/src/health-score.engine.ts` (pure):
  - `computeAssetHealthScore(inputs, weights): AssetHealthScore` — pure function, no IO.
  - Per-tenant `HealthScoreWeights` table so weights are configurable; sensible defaults seeded.
- **Inputs come from existing repositories** — `PmExecutionLogRepository`, `DowntimeRecordRepository`, `SparePartUsageRepository`, `WorkOrderRepository` (failure recurrence), `CalibrationRecordRepository`, `SensorReadingRepository` via `libs/predictive`. No new data captures required.
- **API** — `apps/api/src/modules/asset-health/`:
  - `GET /assets/:id/health` → current score
  - `GET /assets/:id/health/history?days=N` → trend
  - `GET /assets/health/portfolio?siteId=X` → fleet view
- **Cron** — `AssetHealthCronService` recomputes nightly + on relevant domain events (work-order closed, calibration recorded, anomaly detected). Score is materialized, not computed on read.
- **Web** — Asset detail page gains a Health card (score, band, top 3 contributing components with explanation). Dashboard adds an "At-risk assets" widget.
- **Capability** — `CAPABILITY.ASSET_HEALTH` (default-ON for HEALTHCARE, PHARMA, AUTOMOTIVE — anything with the input data).
- **Hooks for future** — score payload is consumed by Phase 6 AI suggestions ("Asset X health dropped to 41/100 due to PM_COMPLIANCE+DOWNTIME — recommend replace bearing"). This is the bridge between predictive and approval.

### Phase 7 Acceptance Criteria
- A Ventilator asset with 3 missed PMs and 2 recent downtime events scores in the red/amber band.
- The score's `components` array names exactly which inputs pushed it down, with normalized 0..1 values and human-readable explanations.
- Engine is pure: zero NestJS, zero TypeORM imports — passes `depcruise:validate`.
- Recompute completes in <500ms per asset on a fleet of 10k assets (verified by K6 script).

---

## Phase 8 — Operational Memory  *(fold-in from strategic review #5)*

**Why now, not later.** Healthcare equipment (especially older imaging, ECMO, specialised lab analysers) is **knowledge-bound**. Every BMET resolution that isn't captured is tribal knowledge lost when that tech leaves. Capturing it costs almost nothing if we build the entity now — and compounds with every work order. Becomes AI context for Phase 6 suggestions and for future Knowledge Graph.

- **Domain** — new `libs/domain/src/operational-memory.ts`:
  - `AssetNote { id, tenantId, assetId, authorId, authorDesignation, noteType: 'resolution' | 'workaround' | 'observation' | 'vendor_tip' | 'escalation' | 'environmental', body, attachments: string[], linkedWorkOrderId?, linkedSparePartIds: string[], tags: string[], createdAt, isPinned, visibility: 'public' | 'org' | 'team' }`
  - Repository `AssetNoteRepository` in `libs/domain` with `findByAsset`, `findRecentByTenant`, `searchByTag`, `findPinned`.
- **Persistence** — `AssetNoteEntity` in `libs/database/src/entities/`; migration `AddAssetNotesTable` with composite indexes `(tenantId, assetId, createdAt DESC)` and a GIN index on `tags`.
- **API** — `apps/api/src/modules/operational-memory/`:
  - `POST /assets/:id/notes` (technician adds note at close-out or during work)
  - `GET /assets/:id/notes` (paginated, default pinned + last 20)
  - `POST /notes/:id/pin` (planner pins for visibility)
  - `GET /notes/search?tag=ventilator-spo2-drift` (cross-asset knowledge search)
- **Work-order close-out integration** — `TaskExecutionScreen.tsx` (mobile) and the web WO complete dialog gain an "Add to operational memory" optional field auto-populated from the close-out notes (one tap to convert into an `AssetNote` with `noteType='resolution'`).
- **AI integration** — when Phase 6 produces a suggestion for an asset, the request to `LlmRouter` includes the last N relevant `AssetNote` records as context (RAG-style; no embedding store needed for v1, just recency + tag match).
- **Capability** — `CAPABILITY.OPERATIONAL_MEMORY` (default-ON everywhere; this is universally valuable).
- **Privacy** — `visibility` field respected at repository read time; `team` notes only visible to users with same designation; `org` to all users in tenant; `public` (rare) visible to cross-tenant SI partners. Default = `org`.

### Phase 8 Acceptance Criteria
- Technician closes a WO; a "Capture as operational memory?" prompt offers to convert the close-out notes into an `AssetNote`.
- Searching `tag=ventilator-spo2-drift` returns all notes across the fleet in <100ms (GIN index verified).
- Phase 6 AI suggestion request payload includes the asset's last 5 notes; explainability surface in the approval inbox cites them ("This recommendation draws on note #1234 by BMET-Senior Ravi").

---

## Phase 9 — Deferred (Not in This Plan)

Explicitly out of scope; tracked as follow-up plans:

1. US TJC / CMS / NFPA / ASHRAE / AIM Act §H templates (same library, country='US' branch).
2. MCP server (`apps/mcp-server`) — separate plan, separate competitive wedge.
3. OpsVision / Contract Pulse / FM Copilot agentic AI — separate plan, uses `libs/ai`.
4. Energy Management (`libs/energy`) and Connected Refrigeration (`libs/coldchain`) product lines.
5. MaintainX / UpKeep / Facilio CSV migration adapters.
6. Hardware RFID reader vendor SDK integration (Zebra RFD40 etc.) — abstraction lands now; vendor adapter in a separate plan.
7. PDF rendering library selection for audit pack.
8. SOC 2 Type 1 and HIPAA BAA process work (org, not product).
9. **Operational Knowledge Graph (strategic review #3)** — defer. Relational + audit log + the new `AssetNote` tags cover 90% of the use case at current volume. Re-evaluate when fleet >100k assets per tenant.
10. **Operations Command Center (strategic review #1)** — defer. Existing dashboards + Asset Health portfolio view (Phase 7) deliver 70% of the value. Full CXO-facing module is a Q3 build.
11. **Edge Runtime + Local AI Inference (strategic review #7)** — defer. Existing offline mobile sync handles 80% of the edge case. Local AI inference needs hardware partner; no customer asking yet.
12. **Operational Data Lake / ClickHouse / TimescaleDB (strategic review #8)** — defer. Postgres + materialized views handle current scale; data lake is a >1k-tenant problem.
13. **Multi-Agent AI Orchestration (strategic review #10)** — defer. Phase 6 (single approval framework) + Phase 7 (health score) + Phase 8 (memory) deliver the substrate. Agents land after MCP server (item 2 above).
14. **Cross-Site Benchmarking dashboards (strategic review #13)** — defer. Asset Health portfolio view (Phase 7) is the v0; full benchmarking module is Q3.
15. **Digital Twin Lite (strategic review #14)** — defer. Asset detail + Health Score + linked sensor data is the v0 twin.
16. **Enterprise Trust Layer as a separate module (strategic review #11)** — defer the named module; the trust *interfaces* (audit immutability, AI provenance, approval history, compliance evidence) are already being added across Phases 5, 6, 7, 8. We can promote them to a single product surface later.

---

## Critical Files to Modify

### New files (Phases 1–5)
- `libs/domain/src/capabilities.ts` — capability registry + resolver  ✅ shipped
- `libs/domain/src/asset-identification.ts` — scan event + service interface
- `libs/domain/src/errors.ts` — `CapabilityDisabledError`  ✅ shipped
- `libs/healthcare-compliance/src/index.ts` + `nabh-templates.ts` — NABH templates (new library)
- `libs/healthcare-compliance/src/healthcare-seed-data.ts` — designations, skills, categories, rules as pure data
- `libs/reporting/src/certification.ts` — audit pack composer
- `libs/database/src/migrations/1717500000000-AddTenantCapabilities.ts`  ✅ shipped
- `libs/database/src/migrations/<ts>-AddMedicalEquipmentProfile.ts`
- `apps/api/src/common/guards/feature-flag.guard.ts` — capability guard  ✅ shipped
- `apps/api/src/common/decorators/requires-capability.decorator.ts`  ✅ shipped
- `apps/api/src/modules/assets/asset-identification.service.ts`
- `apps/api/src/modules/assets/asset-identification.controller.ts` — `POST /assets/scan`
- `apps/api/src/modules/settings/settings.controller.ts` — `GET /settings/capabilities`  ✅ shipped (extended)
- `apps/web/src/lib/useCapabilities.ts` — capability hook  ✅ shipped
- `apps/mobile/src/features/asset-scan/` (NFC, RFID stubs unify with QR)
- `apps/web/src/app/reports/audit-pack/page.tsx`

### New files (Phases 6–8 strategic fold-in)
- `libs/domain/src/ai-suggestion.ts` — `AiSuggestion`, `AiSuggestionPolicy`, repositories, errors
- `libs/ai/src/governance/approval-policy.engine.ts` — pure policy evaluator
- `libs/database/src/entities/ai-suggestion.entity.ts` + `ai-suggestion-policy.entity.ts`
- `libs/database/src/migrations/<ts>-AddAiSuggestionTables.ts`
- `apps/api/src/modules/ai-suggestions/` — service + controller (approval inbox)
- `apps/web/src/app/ai/suggestions/page.tsx` — approval inbox
- `libs/domain/src/asset-health.ts` — `AssetHealthScore`, components, weights, repository
- `libs/asset-health/src/health-score.engine.ts` — pure scoring engine (new lib `@aiagentechx-mms/asset-health`)
- `libs/database/src/entities/asset-health-score.entity.ts` + `health-score-weights.entity.ts`
- `libs/database/src/migrations/<ts>-AddAssetHealthTables.ts`
- `apps/api/src/modules/asset-health/` — service + controller + cron
- `apps/web/src/app/assets/[id]/health/page.tsx` — health detail
- `libs/domain/src/operational-memory.ts` — `AssetNote`, repository
- `libs/database/src/entities/asset-note.entity.ts`
- `libs/database/src/migrations/<ts>-AddAssetNotesTable.ts`
- `apps/api/src/modules/operational-memory/` — service + controller + search

### Files to extend (additive only)
- [libs/domain/src/interfaces.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\interfaces.ts) — add `TenantConfig.capabilities`, `MedicalEquipmentProfile`, `MaintenanceSchedule.aemEligible|riskScore|aemCategory`
- [libs/database/src/entities/extension-profile.entity.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\entities\extension-profile.entity.ts) — add `MedicalEquipmentProfileEntity`
- [libs/database/src/repositories/typeorm-profile.repository.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\database\src\repositories\typeorm-profile.repository.ts) — third profile path
- [libs/domain/src/asset.repository.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\domain\src\asset.repository.ts) — add medical profile methods to `ExtensionProfileRepository`
- [apps/api/src/modules/tenant/tenant-onboarding.service.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts) — capability-driven branching + `seedHealthcare()` block
- [apps/api/src/app.module.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\app.module.ts) — register `MedicalEquipmentProfileEntity` + new repos + global `FeatureFlagGuard`
- [apps/api/src/modules/oee/*.controller.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\oee) — decorate with `@RequiresCapability(CAPABILITY.OEE)`
- [apps/api/src/filters/global-exception.filter.ts](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\filters\global-exception.filter.ts) — map `CapabilityDisabledError → 404`
- `tsconfig.base.json` — register `@aiagentechx-mms/healthcare-compliance`
- Nav components in [apps/web/src/components/](d:\Personal\my-start-up\aiagentechx-mms\apps\web\src\components) — capability-aware menu filter

### Reused existing functions (no rewrite needed)
- Designation seeding loop pattern at [tenant-onboarding.service.ts:150-169](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts#L150-L169)
- Skill seeding loop at [tenant-onboarding.service.ts:172-186](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts#L172-L186)
- AssignmentRule seeding at [tenant-onboarding.service.ts:190-207](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\tenant\tenant-onboarding.service.ts#L190-L207)
- `instantiateIndiaTemplates` shape from [india-factory-act-templates.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\preventive-maintenance\src\india-factory-act-templates.ts)
- Assignment engine `findMatchingRule` + `selectByRule` at [libs/assignment/src/index.ts:261-331](d:\Personal\my-start-up\aiagentechx-mms\libs\assignment\src\index.ts#L261-L331) — used as-is
- `ReportService.executePreBuiltReport` orchestration at [report.service.ts:78-96](d:\Personal\my-start-up\aiagentechx-mms\apps\api\src\modules\reports\report.service.ts#L78-L96) — used as-is
- `LlmRouter` from `libs/ai` — used as-is for capability suggestion stub

---

## Strategic Alignment & Defensibility

This section maps each plan phase to the 15-point strategic architecture review so we can prove the current execution is *compounding* the long-term moat, not orthogonal to it. **Three items fold in (Phases 6–8); twelve defer with architectural hooks.**

| Strategic Item | Plan Treatment | Rationale (PO + CTO) |
|---|---|---|
| #1 Operations Command Center | Defer to Q3. Phase 7 portfolio health view is the v0. | Needs Asset Health Score first — built in Phase 7. Full CXO module without that data is a dashboard with no story. |
| #2 Asset Health Intelligence Engine | **Fold in → Phase 7** | Directly closes Facilio's predictive value-prop gap. We already have `libs/predictive` — promoting it to a named, composable score is the highest-ROI strategic add. |
| #3 Operational Knowledge Graph | Defer. Relational + audit log + Phase 8 tags cover 90% at current volume. | Graph DB is justified at 100k+ asset fleets, not at design partner stage. Phase 8 `AssetNote.tags` + Phase 7 health components encode the same relationships in indexed jsonb today. |
| #4 Root Cause Intelligence | Partially covered by existing `RootCauseClassifierService` in `libs/predictive` + Phase 8 memory. | The 80/20 already exists. Promoting it to a dedicated module is unnecessary in this plan. |
| #5 Operational Memory System | **Fold in → Phase 8** | Compounds with every WO. Cheap to start. Becomes RAG context for Phase 6. Hard to retrofit later because we'd lose all the BMET tribal knowledge produced in the interim. |
| #6 AI Action + Approval Framework | **Fold in → Phase 6** | Non-negotiable for hospital CIO sign-off. Cheap if built now alongside existing `libs/ai`. Retrofitting AI governance post-deployment is a disaster pattern. |
| #7 Edge Runtime + Local AI | Defer. Existing offline mobile sync covers 80% of edge cases. | No customer asking. Local inference needs hardware partner. Re-evaluate after first 5 hospital deployments. |
| #8 Operational Data Lake | Defer. Postgres + materialized views handle current scale. | Data lake is a >1k tenant problem. Phase 7 score is materialized, not computed on read — same architectural pattern, no new infra. |
| #9 Capability Marketplace / Modular Ecosystem | **Already shipped in Phase 1.** Renamed in docs. | The `capabilities[]` array + `INDUSTRY_DEFAULT_CAPABILITIES` registry + `FeatureFlagGuard` IS the marketplace foundation. Rename internally to signal intent. |
| #10 Multi-Agent AI Orchestration | Defer until after MCP server (separate plan) lands. | Phases 6+7+8 give us the substrate (governance + context + memory). Agents come last, not first. |
| #11 Enterprise Trust Layer | Interfaces fold in across Phases 5+6+8 (audit pack, AI suggestion provenance, memory immutability). Standalone module deferred. | Trust is an *attribute* of every action, not a separate module. Building it into each phase compounds; building it as a separate module after the fact = retrofit hell. |
| #12 Energy & Sustainability Intelligence | Defer (was Phase 9 item #4 above). | Adjacent product, not core to NABH wedge. Partner with a hardware vendor when a hospital asks. |
| #13 Cross-Site Benchmarking | Phase 7 portfolio view is v0. Full module deferred. | Same logic as #1. |
| #14 Digital Twin Lite | Phase 7 Asset Health + sensor feed is v0. Heavier twin deferred. | We're not in a "marketing twin" race. |
| #15 Strategic Positioning ("AI-Native Operational Intelligence Platform") | Adopt in messaging from Phase 6 onward. | Plan implementation = the proof. Positioning shift is a marketing decision that follows shipped capabilities. |

### Architectural Hooks Left for Deferred Items

So the deferred items slot in cleanly later:

- **Knowledge Graph**: Phase 8 `AssetNote.tags` + Phase 7 `AssetHealthComponent.name` are normalised vocabularies — same labels a future graph would use as edge types.
- **Operations Command Center**: Phase 7 `GET /assets/health/portfolio` is the data source; future CXO module just composes UI over it.
- **Multi-Agent AI**: Phase 6 `AiSuggestion` envelope is agent-agnostic — `sourceModelKey` field already accommodates "RcaAgent", "ProcurementAgent", "ComplianceAgent" without schema change.
- **Edge Runtime**: capabilities + `EdgeEvent` offline store + Phase 6 suggestion envelope are all serialisable; an edge node just becomes another consumer of the same domain events.
- **Data Lake**: every domain event already flows through `EventBus`; future Kafka → ClickHouse sink is a new consumer, not a refactor.
- **Trust Layer**: `audit-persistence.service.ts` already subscribes to `*`. Phase 6 adds AI-specific events to the same stream. A future Trust module is a query layer over an immutable log we already have.

---

## Regression Boundary (MUST stay untouched)

The following code paths and their tests must continue to pass without modification:

1. [india-factory-act-templates.ts](d:\Personal\my-start-up\aiagentechx-mms\libs\preventive-maintenance\src\india-factory-act-templates.ts) and its spec — content unchanged
2. `OeeService` + `OeeCronService` + `OeeBenchmarkWidget` — only addition is `@RequiresCapability(CAPABILITY.OEE)` decorators; manufacturing tenants get `capabilities = ['oee', ...]` via backfill migration so behavior is identical
3. `AssignmentEngine` core methods — no signature change, no logic change
4. `WorkOrderService`, `WoTaskService` — untouched
5. `TallyConnector`, `RazorpayConnector`, `MetaWhatsAppProvider` — untouched
6. Existing Pharma / Automotive / General onboarding presets — capability list adds the right strings, no behavior change
7. All existing migrations — additive only; new migrations append

---

## Verification Plan

### Unit tests (new)

- `libs/domain/src/capabilities.spec.ts` — `resolveCapabilities` produces correct sets per industry  ✅ shipped
- `libs/healthcare-compliance/src/nabh-templates.spec.ts` — generated templates match spec count + statutory references
- `apps/api/src/common/guards/feature-flag.guard.spec.ts` — capability present → allow; absent → `CapabilityDisabledError`
- `libs/preventive-maintenance/src/aem-risk.spec.ts` — `applyAemRiskAdjustment` reschedules correctly per risk class
- `libs/ai/src/governance/approval-policy.engine.spec.ts` — policy permutations (auto / approve / block) across confidence × suggestionType × tenant policy
- `libs/asset-health/src/health-score.engine.spec.ts` — component weights, normalisation, red/amber/yellow/green band thresholds
- `libs/domain/src/operational-memory.spec.ts` (validation of `AssetNote` shape + visibility enforcement)

### Integration tests (new)

- Onboarding test: `industry='Hospital', country='IN'` → BMET designations seeded, NABH templates seeded, `capabilities` includes `nabh` + `medical_equipment` + `aem` + `qr` + `nfc` + `rfid_scan`, `oee` NOT in capabilities
- Onboarding test: existing `industry='Automotive'` → capabilities include `oee` + `calibration`; behavior matches baseline snapshot
- Asset identification test: scan event with rfidTag resolves to same Asset as the QR equivalent
- Assignment test: create WO on a Ventilator asset; only users with `SK-VENT` skill considered; manufacturing users excluded
- Capability guard test: tenant without `oee` → `GET /oee/summary` returns 404 via global exception filter
- Hybrid tenant test: capabilities `['oee', 'nabh', 'medical_equipment']` — both OEE and NABH endpoints accessible
- **AI suggestion test (Phase 6)**: Hospital tenant — predictive risk event creates an `AiSuggestion` with `status='proposed'`, not a WO. After approval by a user with `approver` role, the WO is created and the audit log contains the suggestion id + decided-by + decided-at.
- **AI suggestion auto-execute test (Phase 6)**: Manufacturing tenant with policy `requiresApproval=false`, confidence 0.92 — suggestion auto-executes; audit log shows `status='auto_executed'`.
- **Asset Health test (Phase 7)**: Ventilator with 3 missed PMs + 2 recent downtimes → score lands in red band; components array names PM_COMPLIANCE + DOWNTIME_FREQUENCY with normalized values; portfolio endpoint returns it.
- **Asset Health weights override test (Phase 7)**: Tenant overrides default weights (lift `sensor_anomaly` weight 2×) → recomputed score reflects the change deterministically.
- **Operational Memory test (Phase 8)**: Technician adds note via `POST /assets/:id/notes`; `GET /notes/search?tag=foo` finds it; visibility `team` is respected (other-designation user does not see it).
- **AI + Memory integration test (Phase 6 ⨯ 8)**: AI suggestion request payload for asset X includes the last 5 `AssetNote` rows; suggestion explanation cites at least one note id.

### Regression tests (must still pass unchanged)
- All existing `libs/preventive-maintenance/**/*.spec.ts`
- All existing `libs/assignment/**/*.spec.ts`
- All existing `libs/workflow/**/*.spec.ts`
- All existing `apps/api/**/*.spec.ts`
- OEE benchmark spec
- India Factory Act seed spec

### Manual / E2E
- Onboard a new "Apollo Hospital — Bangalore" tenant with industry=Hospital, country=IN. Verify: web menu shows Work Orders / PM / NABH Audit Pack / Procedures / Reports; does NOT show OEE / Factory Act / PESO. Mobile shows QR + NFC + RFID scan options.
- Onboard a new "Tata Motors — Pune" tenant with industry=Automotive. Verify: menu still shows OEE / Factory Act exactly as today. Does NOT show NABH / MedicalEquipment / AEM.
- Hybrid: switch the Apollo tenant's capability list to add `oee` via admin tool → OEE menu reappears within one menu refresh, no redeploy.

### Architecture lint
- `npm run depcruise:validate` must pass. `libs/healthcare-compliance` must not import NestJS or TypeORM. Verified by dep-cruiser rule extension.

---

## Architecture Self-Check (against [AGENTS.md](d:\Personal\my-start-up\aiagentechx-mms\AGENTS.md))

- [x] `libs/healthcare-compliance` is framework-free — no NestJS, no TypeORM, no HTTP
- [x] `libs/preventive-maintenance` AEM extension is pure — `applyAemRiskAdjustment` is a function on data
- [x] `MedicalEquipmentProfile` domain model in `libs/domain`; TypeORM entity in `libs/database`; mapper in repository
- [x] No business logic in controllers — `FeatureFlagGuard` is delivery-layer cross-cutting concern, not business
- [x] No new ORM leakage outside `libs/database`
- [x] All new repository methods are domain-specific (`findMedicalEquipmentProfileByAssetId`, not `find(opts)`)
- [x] All new errors are pure domain errors (`CapabilityDisabledError`, `MedicalEquipmentProfileNotFoundError`) — global exception filter maps to HTTP
- [x] Tenant isolation preserved — every new repository method takes `tenantId` and filters
- [x] Capability strings in pure registry — no business code branches on industry; only on capability
- [x] BMET / HTM are configuration data — no new role-type enum, no engine change, no hardcoded designation string

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| `capabilities[]` backfill migration misses a tenant → manufacturing module disappears | Backfill SQL maps existing booleans (`enable_oee` → `'oee'`) deterministically; integration test seeds a fixture and asserts pre/post equivalence. |
| `FeatureFlagGuard` accidentally hides a public/health endpoint | Whitelist health/readiness/auth routes via metadata absence (no decorator → no gate). Guard returns true when no `@RequiresCapability` is present. |
| Healthcare seed data collides with an existing tenant's manually-created designation codes | Seeder is idempotent (check name+code before insert), same pattern as Pharma/Automotive seeders. |
| RFID hardware vendors fragment the abstraction | Land the BLE/NFC abstraction interface now in `libs/integration/src/rfid/`; ship only NFC (built-in on most phones) productionized. Vendor SDKs in follow-up plans. |
| Sales asks for US TJC before we ship — pulls forward Phase 6.1 | NABH and TJC share the same template engine; adding US templates is one new file + one country-gated branch. ~3-5 days work. Plan stays additive. |

---

## Confirmation of User's Two Direct Questions

> "make sure it is well architected and not effect manufacturing related things"

**Confirmed.** Every change is additive: new entity, new library, new endpoints, new decorators. The only modifications to existing files are:
- Add columns to `tenant_configs` (with safe default).
- Add `@RequiresCapability` decorators to OEE controllers (no-op for manufacturing tenants because their backfill includes `'oee'`).
- One new migration that backfills capability strings from existing boolean flags.

The manufacturing path stays bit-for-bit identical at runtime for existing tenants. Architectural lint (dep-cruiser) enforces the boundary.

> "previous role along with technician/mechanic now we will have BMET/HTM along with skill set which will be a rule for medical related asset category right?"

**Confirmed.** The existing 3-layer role architecture supports this perfectly:
- **Layer 1 (IAM role types)** — BMET and HTM technicians use the same `executor` role type; HTM managers use `planner` + `approver`. No new role types.
- **Layer 2 (MMS designations)** — BMET / HTM are new `Designation` rows seeded for `Hospital` industry. Mechanic / Electrician / Fitter remain for manufacturing tenants. Both can coexist in a hybrid tenant.
- **Layer 3 (Skills + Rules)** — `SK-VENT`, `SK-PMON`, `SK-AEM`, etc. are seeded as skills. `AssetCategorySkillRequirement` maps each medical asset category to its mandatory skill. `AssignmentRule` "Critical Medical Equipment" picks the SkillMatch strategy with mandatory skill enforcement.
- The assignment engine at [libs/assignment/src/index.ts:95-375](d:\Personal\my-start-up\aiagentechx-mms\libs\assignment\src\index.ts#L95-L375) reads these rules from the database. Zero engine code change. A medical-equipment WO routes to a BMET; a machine-tool WO routes to a Mechanic; both flow through the same engine.
