# Architecture Decision Records — Index

This index lists every architecture decision record (ADR) for AIOpsXpert. Each ADR captures a non-trivial architectural choice with its context, the decision itself, alternatives considered, and the consequences. ADRs are append-only — they are superseded, never edited (apart from the decision log at the bottom).

**Reading order for new engineers:** start with ADR-0002 (architecture boundary), then ADR-0003 (repository pattern), then read others as the codebase touches them.

---

## Accepted ADRs

| # | Title | Status | Date | Scope |
| --- | --- | --- | --- | --- |
| [0001](ADR-0001-regulated-process-workflow.md) | Regulated Process Workflow Architecture | Accepted | 2026-05-26 | LC, IPQA, Batch, Deviation, Changeover, future regulated flows |
| [0002](ADR-0002-layered-architecture-framework-independence.md) | Layered Architecture & Framework / ORM Independence | Accepted | 2026-05-26 | Whole codebase |
| [0003](ADR-0003-repository-pattern.md) | Repository Pattern With Domain-Specific Interfaces | Accepted | 2026-05-26 | All persistence |
| [0004](ADR-0004-iam-boundary.md) | IAM Boundary: AIOpsXpert as Pure JWT Consumer | Accepted | 2026-05-26 | Authentication, authorization, user/tenant management |
| [0005](ADR-0005-error-handling.md) | Pure Domain Errors + Global Exception Filter | Accepted | 2026-05-26 | Error generation, propagation, response shaping |
| [0006](ADR-0006-tenant-isolation.md) | Tenant Isolation via JWT-Resolved `tenantId` | Accepted | 2026-05-26 | Every query, event, blob, cache key, audit row |
| [0007](ADR-0007-observability-contract.md) | Observability Contract: Trace Fields, Structured Logs, OpenTelemetry | Accepted | 2026-05-26 | Every log line, event, audit row, outbound call |
| [0008](ADR-0008-llm-provider-abstraction.md) | Pluggable LLM Provider Abstraction | Accepted | 2026-05-26 | Every AI / LLM feature |
| [0009](ADR-0009-ai-credential-architecture.md) | AI Credential & Routing Architecture (Two-Table + Envelope Encryption + BYOK) | Accepted | 2026-05-26 | LLM credential storage, routing, usage tracking |
| [0010](ADR-0010-offline-first-mobile-sync.md) | Offline-First Mobile Sync: Idempotency, Attachment-First, Conflict UI, DLQ | Accepted | 2026-05-26 | Every offline-capable mobile mutation |
| [0011](ADR-0011-shared-population-prior-ml-models.md) | Shared Population-Prior ML Models (Not Per-Tenant) | Accepted | 2026-05-26 | Every ML model on industrial telemetry |
| [0012](ADR-0012-anomaly-detection-methodology.md) | Anomaly Detection: Shift-Aware, State-Clustered, Robust Statistics | Accepted | 2026-05-26 | All anomaly detection on sensor data |
| [0013](ADR-0013-asset-health-score.md) | Asset Health Score: Composable + Explainable Formula | Accepted | 2026-05-26 | The 0-100 Asset Health Score surface |
| [0014](ADR-0014-ml-training-pipeline.md) | ML Training Pipeline: Streaming + Event-Triggered + Drift Detection | Accepted | 2026-05-26 | ML feature computation and retraining |
| [0015](ADR-0015-forum-provider-abstraction.md) | Forum Provider Abstraction (Discourse v1, Migration-Ready) | Accepted | 2026-05-26 | Community forum feature |
| [0016](ADR-0016-compliance-path-soc2-iso27001.md) | Compliance Path: SOC 2 + ISO 27001 in Parallel | Accepted | 2026-05-26 | Platform compliance commitments |
| [0017](ADR-0017-canonical-operational-topology.md) | Canonical Operational Topology Model (`TopologyNode`) | Accepted | 2026-05-26 | All spatial / hierarchical operational context |
| [0037](ADR-0037-single-deployable-role-differentiated-scaling.md) | Single Deployable, Role-Differentiated Scaling | Accepted | 2026-06-22 | Backend/frontend deployment topology for the AIOpsXpert rename and manufacturing-ops expansion |
| [0038](ADR-0038-warehouse-and-inventory-model.md) | Warehouse & Inventory Model (Material Master, Variants, Batch Extension) | Accepted | 2026-06-22 | RM/FG stock across general manufacturing, Apparel, Pharma API, Pharma Drug Product |
| [0039](ADR-0039-rm-sourcing-procurement-model.md) | RM Sourcing/Procurement Model: Extend, Don't Duplicate | Accepted | 2026-06-22 | Raw-material procurement, distinct from MRO spares |
| [0040](ADR-0040-visitor-management-model.md) | Visitor Management Model | Accepted | 2026-06-22 | Visitor pre-registration, check-in/out, host notification |
| [0041](ADR-0041-fg-dispatch-outbound-logistics-model.md) | FG Dispatch / Outbound Logistics Model | Accepted | 2026-06-22 | Finished-goods picking, packing, dispatch |
| [0042](ADR-0042-physical-identifier-and-capture-method-strategy.md) | Physical Identifier & Capture-Method Strategy | Accepted | 2026-06-22 | QR/barcode/RFID/NFC across Asset, Warehouse, Visitor Management |
| [0043](ADR-0043-multi-tier-stores-and-internal-replenishment.md) | Multi-Tier Stores (Main Store / Sub-Store) and Internal Replenishment | Accepted | 2026-06-22 | Internal stock flow between central RM store and line-side sub-stores |
| [0044](ADR-0044-stock-reconciliation-audit-and-freezing.md) | Stock Reconciliation, Audit, and Freezing; Production Returns | Accepted | 2026-06-22 | Cycle counts, regulatory stock audits, quality holds, production returns |
| [0045](ADR-0045-product-principles-and-ai-readiness.md) | Product Principles (Avoiding SAP/Oracle-Class Pain Points) and AI-Readiness | Accepted | 2026-06-22 | Platform-wide — every module built from this date forward |
| [0046](ADR-0046-warehouse-analytics-dashboards-reports.md) | Warehouse Analytics, Dashboards & Reports | Accepted | 2026-06-22 | Stock-on-hand, material in/out, utilization, expiry, low-stock, accuracy, KPI catalog |
| [0047](ADR-0047-stock-availability-quality-status.md) | Stock Availability, Quality Status & Lot–Location Semantics | Accepted | 2026-06-22 | Available-to-Promise, goods-receipt quality status, negative-stock/concurrency prevention |
| [0048](ADR-0048-unit-of-measure-model.md) | Unit of Measure Model | Accepted | 2026-06-22 | Purchase/issue/stock UoM conversion |
| [0049](ADR-0049-quality-and-inspection-service.md) | Quality & Inspection Service | Accepted | 2026-06-22 | Incoming/in-process/final inspection, sampling, GxP deviation management |
| [0050](ADR-0050-bill-of-materials-kitting-consumption.md) | Bill of Materials, Kitting & Production Consumption | Accepted | 2026-06-22 | BOM/recipe/tech-pack definition and production material consumption |
| [0051](ADR-0051-putaway-pick-strategy-engines.md) | Putaway & Pick Strategy Engines | Accepted | 2026-06-22 | Named, bounded putaway/pick strategies |
| [0052](ADR-0052-abc-xyz-inventory-classification.md) | ABC/XYZ Inventory Classification | Accepted | 2026-06-22 | Consumption-value/demand-variability classification |
| [0053](ADR-0053-work-center-master.md) | Work Center Master (Production Lines + Work Locations) | Accepted | 2026-06-22 | Classification, capacity, labor-type master data on the topology spine |
| [0054](ADR-0054-foundational-entities-mo-timeline-cost.md) | Three Foundational Entities: ManufacturingOrder, TimelineEvent, CostSnapshot | Accepted | 2026-06-22 | Production spine, activity feed, cost rollup — schema ships Layer 1 |
| [0055](ADR-0055-delivery-discipline-architectural-freeze.md) | Delivery Discipline & Architectural Freeze | Accepted | 2026-06-22 | Platform-wide delivery process and the post-Layer-1 architecture freeze |

---

## Grouped reading guides

### "I'm new to the codebase"
1. [ADR-0002](ADR-0002-layered-architecture-framework-independence.md) — the layer rules every line of code obeys
2. [ADR-0003](ADR-0003-repository-pattern.md) — how persistence is structured
3. [ADR-0005](ADR-0005-error-handling.md) — how errors flow
4. [ADR-0006](ADR-0006-tenant-isolation.md) — the tenant filtering invariant
5. [ADR-0007](ADR-0007-observability-contract.md) — the five mandatory log fields

### "I'm touching auth or identity"
- [ADR-0004](ADR-0004-iam-boundary.md) — AIOpsXpert does not issue tokens
- [ADR-0006](ADR-0006-tenant-isolation.md) — JWT-resolved tenantId

### "I'm building an AI / LLM feature"
- [ADR-0008](ADR-0008-llm-provider-abstraction.md) — never call a provider directly
- [ADR-0009](ADR-0009-ai-credential-architecture.md) — routing, credentials, cost caps
- [ADR-0007](ADR-0007-observability-contract.md) — usage logging and cost tracking

### "I'm building an ML / predictive feature"
- [ADR-0011](ADR-0011-shared-population-prior-ml-models.md) — one artefact, not per-tenant
- [ADR-0012](ADR-0012-anomaly-detection-methodology.md) — never plain 3σ
- [ADR-0013](ADR-0013-asset-health-score.md) — explainable composite, never opaque
- [ADR-0014](ADR-0014-ml-training-pipeline.md) — three cadences

### "I'm touching pharma / regulated flows (LC, IPQA, batch release, deviation)"
- [ADR-0001](ADR-0001-regulated-process-workflow.md) — the full regulated architecture
- [ADR-0006](ADR-0006-tenant-isolation.md) — extension to regulated aggregates
- [ADR-0016](ADR-0016-compliance-path-soc2-iso27001.md) — compliance overlay

### "I'm touching mobile / offline"
- [ADR-0010](ADR-0010-offline-first-mobile-sync.md) — the five hardening patterns

### "I'm integrating a third-party service" (forum, payments, messaging, etc.)
- [ADR-0015](ADR-0015-forum-provider-abstraction.md) — the migration-ready pattern (template)

### "I'm building Warehouse, RM Sourcing, Dispatch, or Visitor Management" (the AIOpsXpert manufacturing-ops expansion)
- [ADR-0037](ADR-0037-single-deployable-role-differentiated-scaling.md) — stays one deployable, no microservices yet
- [ADR-0038](ADR-0038-warehouse-and-inventory-model.md) — Material/Variant/StockLot/Batch schema, start here
- [ADR-0039](ADR-0039-rm-sourcing-procurement-model.md) — extend `PurchaseOrder`, don't fork it
- [ADR-0040](ADR-0040-visitor-management-model.md) — Visitor Management
- [ADR-0041](ADR-0041-fg-dispatch-outbound-logistics-model.md) — FG Dispatch
- [ADR-0042](ADR-0042-physical-identifier-and-capture-method-strategy.md) — QR/barcode/RFID/NFC, reuse the existing `CAPABILITY` registry
- [ADR-0043](ADR-0043-multi-tier-stores-and-internal-replenishment.md) — sub-stores are `TopologyNode`s, not a new hierarchy
- [ADR-0044](ADR-0044-stock-reconciliation-audit-and-freezing.md) — cycle counts, audits, freezing, returns
- [ADR-0045](ADR-0045-product-principles-and-ai-readiness.md) — the standing product-quality bar every module above is checked against
- [ADR-0046](ADR-0046-warehouse-analytics-dashboards-reports.md) — dashboards/KPIs, reuse existing dashboard-service pattern
- [ADR-0047](ADR-0047-stock-availability-quality-status.md) — ATP, quality status, the goods-receipt→QC→release gate
- [ADR-0048](ADR-0048-unit-of-measure-model.md) — purchase/issue/stock UoM conversion

### "I'm building BOM, Quality/Inspection, Work Centers, or production-order plumbing" (Layer 2-3 of the manufacturing-ops expansion)
- [ADR-0049](ADR-0049-quality-and-inspection-service.md) — reuses `libs/process-workflow`, do not build a new state machine
- [ADR-0050](ADR-0050-bill-of-materials-kitting-consumption.md) — versioned BOM, `explodeBom`/`issueKit`
- [ADR-0051](ADR-0051-putaway-pick-strategy-engines.md) — named putaway/pick strategy engines
- [ADR-0052](ADR-0052-abc-xyz-inventory-classification.md) — explainable ABC/XYZ classification, periodic job
- [ADR-0053](ADR-0053-work-center-master.md) — `WorkCenter` profile on `TopologyNode`, not a new hierarchy
- [ADR-0054](ADR-0054-foundational-entities-mo-timeline-cost.md) — `ManufacturingOrder`/`TimelineEvent`/`CostSnapshot`, schema ships Layer 1

### "I'm deciding what to build next, or proposing a new ADR" (delivery process)
- [ADR-0055](ADR-0055-delivery-discipline-architectural-freeze.md) — the 4-layer customer-gated rollout, the `SystemOfRecordValidated` gate, and the architecture freeze — read this before writing ADR-0056+

---

## Proposed / backlog ADRs

These decisions are known to exist but have not yet been written as full ADRs. Each is a candidate for a future ADR-revision sprint. Listed by likely importance.

| Suggested # | Title | Why it's needed |
| --- | --- | --- |
| 0018 | Event Bus + `DomainEvent<T>` Contract (broad) | Currently inside [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 5; broaden to cover non-regulated events (asset transferred, PM completed, etc.). High priority — next after Sprint 7 per founder direction |
| 0019 | Assignment Engine: Rule-Driven Strategy Selection | Captured in [ROLE_ASSIGNMENT_SPEC.md](../../../ROLE_ASSIGNMENT_SPEC.md); formalise the rule-priority + skill-filter + strategy chain |
| 0020 | Work Order Lifecycle State Machine | Implicit in `libs/workflow`; formalise the states, transitions, version-locking |
| 0021 | BaseResponse Envelope + i18n Strategy | Currently implicit in [ADR-0005](ADR-0005-error-handling.md) and [ERROR_HANDLING.md](../../../ERROR_HANDLING.md); deserves its own ADR for the success-path contract and intlCode catalogue rules |
| 0022 | Time Semantics (UTC storage, trustedOccurredAt, tenant TZ rendering) | Drafted as a Sprint 7 Week 0 charter; promote to full ADR if Sprint 7 reveals real complexity |
| 0023 | Feature Flag Strategy (`libs/feature-flags`) | Implemented in Sprint 4; document the rollout patterns and naming conventions |
| 0024 | Master Data Decentralisation (per-tenant Designations, Skills, Categories) | Captured partially in [ROLE_ASSIGNMENT_SPEC.md](../../../ROLE_ASSIGNMENT_SPEC.md); formalise the principle |
| 0025 | Connector Reliability Pattern (DLQ + Heartbeat) | Implemented in Sprint 5 (`libs/integration`); document the pattern for new connectors |
| 0026 | API Versioning Strategy (`/api/v1`) and Breaking-Change Rules | Implicit; formalise when v2 is allowed |
| 0027 | Air-Gapped / On-Prem Deployment Variant | Mentioned in [ADR-0016](ADR-0016-compliance-path-soc2-iso27001.md); deserves its own architecture |
| 0028 | Storage Adapter Boundary (S3 / GCS / on-prem MinIO) | Implicit; formalise the abstraction for blob storage |
| 0029 | Cache Adapter Boundary (Redis / in-memory fallback) | Implemented in Sprint 5 `libs/cache`; formalise the contract and invalidation patterns |
| 0030 | Frontend State Architecture (React + state stores) | Captured in [FRONTEND_RULES.md](../../../FRONTEND_RULES.md); pull out the architectural pieces |
| 0031 | Mobile vs Web Code Sharing Strategy | Implicit; document what is shared (`libs/api-client`) and what is not |
| 0032 | Migration Strategy (TypeORM migrations, zero-downtime rules) | Captured partly in [DEPLOYMENT.md](../../../DEPLOYMENT.md); formalise |
| 0033 | Device Registration & Trust Model | The `actorDeviceId` / `captureDeviceId` fields exist in [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 11 + [ADR-0007](ADR-0007-observability-contract.md) but the source of `deviceId` (IAM cert, mobile-app UUID, IT-issued asset tag) is not formalised. Defer until LC pilot reveals real device-trust need. **Note:** user identity itself is fully covered by IAM ([ADR-0004](ADR-0004-iam-boundary.md)); this ADR covers only the device-side identity that IAM does not own |
| 0034 | Delegated Action Model ("on-behalf-of") | Audit rows currently carry a single `actorUserId`. Future pharma workflows may require deputies (Alice approving on behalf of Bob during leave). Defer until a real customer requirement appears |
| 0035 | Topology Stability & Move History | Equipment relocation / refurbishment / retirement audit story. Sketched in [ADR-0017](ADR-0017-canonical-operational-topology.md) "Future work"; promote when the first contamination-trace investigation requires it |
| 0036 | Operational Context Resolution Rules | Analytics-time rollup rules (Deviation `topologyNodeId` → Site / Plant / Building / Line). Sketched in [ADR-0017](ADR-0017-canonical-operational-topology.md) "Future work"; defer until analytics layer is built (Sprint 11+) |

These are tracked here so they are not lost; an ADR-revision sprint can pick them up in priority order. Adding entries to this backlog is allowed at any time; promoting one to an Accepted ADR follows the same process as ADR-0001 (Context → Decision → Alternatives → Consequences → Decision log).

---

## ADR conventions

- **Numbering** is sequential. Never reuse a number, even for superseded ADRs.
- **Status** is one of `Proposed`, `Accepted`, `Superseded by ADR-NNNN`, `Deprecated`. Status changes are dated in the decision log inside the ADR.
- **Date** is the date the status moved to its current value.
- **Scope** is one line — what part of the codebase or business the ADR governs.
- **Decision log** is append-only inside each ADR. Edits to historical decisions are forbidden; supersede with a new ADR instead.
- **Filename** is `ADR-NNNN-kebab-case-title.md` under `docs/architecture/decisions/`.
- **Cross-references** to other ADRs use relative links. Cross-references to specs use repository-relative paths.

## When to write an ADR

Write an ADR when:

- A decision binds future code structure (architecture boundary, repository pattern, error handling).
- A decision has alternatives that other engineers would reasonably reach for (always document why we did not).
- A decision is hard or expensive to reverse (envelope encryption, per-tenant routing tables).
- A decision touches a regulatory / compliance commitment.

Do not write an ADR for:

- Library version bumps (use the lockfile + release notes).
- One-off bug fixes.
- UI styling decisions (use [UI_RULES.md](../../../UI_RULES.md) / [FRONTEND_RULES.md](../../../FRONTEND_RULES.md)).
- Code conventions enforceable by lint (use ESLint config).

---

*Index last updated: 2026-06-22.*
