# Strategic Roadmap — 6–18 Month Horizon

> **Scope of this document:** The 12 strategic items that were explicitly deferred from the Healthcare Vertical plan (see [plan](C:/Users/USER/.claude/plans/make-sure-it-is-greedy-porcupine.md)). Each item has an architectural hook already present in the current build so it can slot in cleanly when prioritised.

---

## Q3 2026 — Command & Intelligence Layer

### 1. Operations Command Center

**What:** A CXO-facing live dashboard combining fleet health, open incidents, SLA breach risk, and AI suggestion queue into a single operational view.

**Why deferred:** Needs Asset Health Score portfolio endpoint (Phase 7, shipped) as its data source. Building the UI before the data existed would have been a dashboard with no story.

**Architectural hooks already in place:**
- `GET /assets/health/portfolio` — fleet health data ready
- `AiSuggestion` approval inbox — suggestion queue ready
- `Incident` entity + state machine — incident feed ready
- `EventBus` — real-time updates via SSE/WebSocket

**Estimated effort:** 3 weeks (web frontend + new `OperationsCommandController`)

---

### 2. Cross-Site Benchmarking Dashboards

**What:** Tenant-wide and cross-site comparison of MTTR, MTBF, uptime, PM compliance, OEE (manufacturing) across locations.

**Why deferred:** Asset Health portfolio view (Phase 7) delivers 70% of the value. Full benchmarking module requires site-aggregation queries with date-range slicing.

**Architectural hooks:**
- `TopologyNode` hierarchy — site grouping ready
- `computeAssetReliability()` engine — KPIs already computed per asset
- `AssetHealthScore` materialized table — queryable by siteId + tenantId

**Estimated effort:** 2 weeks (new reporting queries + web component)

---

## Q3 2026 — Knowledge & Memory

### 3. Operational Knowledge Graph

**What:** A queryable graph of asset → note → incident → WO → vendor relationships enabling "what happened to this asset over its lifetime" queries.

**Why deferred:** Relational + GIN-indexed `AssetNote.tags` covers 90% of the use case at current fleet sizes. A graph DB (Neo4j / AWS Neptune) is justified at 100k+ assets per tenant.

**Architectural hooks:**
- `AssetNote.tags` — normalised vocabulary ready (same labels a graph would use as edge types)
- `AssetHealthComponent.name` — enum of relationship types
- All domain events flow through `EventBus` — future graph ingest is a new subscriber

**Estimated effort:** 6 weeks (Neo4j setup + sync worker + query API)

---

### 4. Root Cause Intelligence (standalone)

**What:** A named service that takes a failure event and returns a ranked list of probable root causes with evidence citations from WO history, sensor data, and operational notes.

**Why deferred:** `RootCauseClassifierService` in `libs/predictive` already covers 80% of the use case. A standalone module adds the evidence-citation layer.

**Architectural hooks:**
- `libs/predictive` — classifier already running
- `AssetNote` (Phase 8) — technician notes as RCA evidence
- `AiSuggestion.explanation` — evidence format already defined

**Estimated effort:** 4 weeks (new `libs/root-cause` + API endpoint + explanation surface)

---

## Q4 2026 — Infrastructure

### 5. Edge Runtime + Local AI Inference

**What:** An on-device or on-premise runtime for hospitals / factories with strict data sovereignty requirements — runs PM scheduling, anomaly detection, and WO creation without outbound internet.

**Why deferred:** Existing offline mobile sync handles 80% of the edge case. Local AI inference needs a hardware partner. No customer asking yet.

**Architectural hooks:**
- `CAPABILITY.SOVEREIGN_AI` + `TenantConfig.airGappedMode` — flag already in TenantConfig; `LlmRouter` already blocks outbound calls when set
- `EdgeEvent` entity — offline event store already exists
- `AiSuggestion` envelope — serialisable; an edge node becomes another consumer
- `CAPABILITY.OFFLINE_MODE` — mobile sync protocol already handles reconnect/replay

**Estimated effort:** 8 weeks (edge daemon + local model packaging + sync protocol extension)

---

### 6. Operational Data Lake (ClickHouse / TimescaleDB)

**What:** A columnar analytics store for long-retention time-series queries — energy trends, multi-year OEE, fleet-wide calibration history.

**Why deferred:** Postgres + materialized views handle current scale. Data lake is a >1k tenant problem.

**Architectural hooks:**
- All domain events already flow through `EventBus` — a future Kafka → ClickHouse sink is a new subscriber, not a refactor
- `AssetHealthScore` materialization pattern — same architecture works in ClickHouse
- `OeeRecord`, `MeterReadingEntity`, `SensorReadingEntity` — all timestamped; ready to stream

**Estimated effort:** 6 weeks (Kafka wiring + ClickHouse schema + read-through query layer)

---

## Q4 2026 — AI Platform

### 7. Multi-Agent AI Orchestration

**What:** An agent-orchestration layer where specialised agents (RCA Agent, Procurement Agent, Compliance Agent) collaborate asynchronously to resolve complex operational queries.

**Why deferred:** Phase 6 (single approval framework) + Phase 7 (health score) + Phase 8 (memory) provide the substrate. Agents land after the MCP server (item 8 below).

**Architectural hooks:**
- `AiSuggestion.sourceModelKey` — already agent-agnostic (`'RcaAgent'`, `'ProcurementAgent'` slots in without schema change)
- `ASSET_NOTE_REPOSITORY` — RAG context already injected into suggestions
- `LlmRouter` — multi-provider, extensible to agent-specific model keys

**Estimated effort:** 6 weeks (MCP server + agent definitions + orchestration harness)

---

### 8. MCP Server (`apps/mcp-server`)

**What:** A Model Context Protocol server exposing the MMS domain as structured tools for Claude agents — asset lookup, WO creation, calibration status, NABH compliance status.

**Why deferred:** Separate competitive wedge. Parallel plan.

**Architectural hooks:**
- All domain repositories expose typed interfaces — MCP tools are thin wrappers
- `LlmRouter` — already routes to Claude; MCP extends the same provider abstraction
- `AiSuggestion` approval flow — MCP agent actions route through existing governance

**Estimated effort:** 4 weeks (MCP tool definitions + auth bridge + rate limiting)

---

## 2027 — Enterprise Platform

### 9. Capability Marketplace (formal)

**What:** A self-service portal where tenants browse, trial, and activate capability bundles — with billing integration and usage metering per capability.

**Why deferred:** The `capabilities[]` array + `INDUSTRY_DEFAULT_CAPABILITIES` + `FeatureFlagGuard` IS the marketplace foundation. The UI and billing layer are the remaining work.

**Architectural hooks:**
- `CAPABILITY` const-object — all capability tokens defined
- `PlanEnforcementEngine` — plan limits already enforced
- `BillingService` + Razorpay/Stripe — payment integration ready
- `GET /settings/capabilities` — tenant capability read endpoint ready

**Estimated effort:** 4 weeks (marketplace UI + trial activation flow + metering hooks)

---

### 10. Enterprise Trust Layer (standalone module)

**What:** A dedicated product surface that makes the trust interfaces (audit immutability, AI provenance, approval history, compliance evidence) visible as a unified "Trust Dashboard" for enterprise buyers.

**Why deferred:** Trust is an *attribute* of every action, not a separate module. The interfaces are already distributed across Phases 5, 6, 7, 8.

**Architectural hooks:**
- `audit-persistence.service.ts` — subscribes to all `*` events; immutable log already exists
- `AiSuggestion` provenance — `sourceModelKey`, `proposedAt`, `decidedBy`, `decidedAt` already stored
- `ElectronicSignature` entity — e-signatures already captured
- `composeNabhAuditPack()` — evidence graph already composed

**Estimated effort:** 3 weeks (new Trust Dashboard page + unified query API)

---

### 11. Energy & Sustainability Intelligence

**What:** Energy consumption tracking, carbon footprint per asset, sustainability reporting aligned with ESG frameworks (GRI, TCFD, India BEE).

**Why deferred:** Adjacent product. Not core to NABH wedge. Partner with hardware vendor when a hospital or factory asks.

**Architectural hooks:**
- `MeterReadingEntity` — utility meter data already captured
- `OeeRecord` — production throughput already tracked (energy per unit computable)
- `CAPABILITY.ENERGY_MANAGEMENT` — capability token slot available in registry

**Estimated effort:** 8 weeks (new `libs/energy` + meter integration + ESG report templates)

---

### 12. Digital Twin Lite

**What:** A visual representation of an asset's live state — sensor feeds, health score, linked maintenance history, and predictive trajectory — rendered as an interactive asset "passport".

**Why deferred:** Asset detail page + Asset Health Score + linked sensor data is the v0 twin. Heavier twin needs 3D model integration or P&ID diagram overlay.

**Architectural hooks:**
- `AssetHealthScore` with named components — structured data ready for visualization
- `SensorReadingEntity` + `SensorDeviceEntity` — live telemetry stream ready
- `AssetNote` — technician knowledge feeds into the timeline
- `CalibrationRecord` + `PmExecutionLog` — maintenance history ready for timeline

**Estimated effort:** 8 weeks (new `apps/web/app/assets/[id]/twin` page + diagram renderer + live SSE feed)

---

## Guiding Principle

All 12 items are additive. None require rearchitecting what is already shipped. The hooks listed above are the specific extension points — when any item is prioritised, the team starts at the hook, not from scratch.

US TJC / CMS / NFPA templates follow the same `instantiateNabhTemplates()` pattern — one new file, one country-gated branch, no engine changes.
