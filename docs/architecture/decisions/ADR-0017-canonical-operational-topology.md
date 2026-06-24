# ADR-0017 — Canonical Operational Topology Model

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing implementation discovered during Sprint 7 planning)
- **Scope:** All spatial / hierarchical operational context across the platform — sites, plants, buildings, lines, zones — and the rules for anchoring operational records to that context
- **Related:** [ADR-0001](ADR-0001-regulated-process-workflow.md) Principle B (operational anchoring), [ADR-0002](ADR-0002-layered-architecture-framework-independence.md), [ADR-0003](ADR-0003-repository-pattern.md), [ADR-0006](ADR-0006-tenant-isolation.md)

---

## Context

While planning Sprint 7, the team discovered that the codebase **already** has a generic, tenant-aware operational topology engine in [libs/domain/src/topology.ts](../../../libs/domain/src/topology.ts) + [libs/database/src/entities/topology-node.entity.ts](../../../libs/database/src/entities/topology-node.entity.ts) + [libs/database/src/repositories/typeorm-topology-node.repository.ts](../../../libs/database/src/repositories/typeorm-topology-node.repository.ts). It supports a 6-level hierarchy, materialized-path indexing, ancestor / subtree / find-containing-asset queries, multi-vertical naming (factory, hospital, retail), and tenant isolation.

The Sprint 7 plan initially proposed adding parallel `areas` and `lines` lightweight tables. This would have created a competing hierarchy and fragmented the operational graph. The right action is to formalise the existing `TopologyNode` as canonical.

A second discovery: a parallel **dead-code** legacy hierarchy (`site_section / site_location / site_zone`) exists in source ([hierarchy.entity.ts](../../../libs/database/src/entities/hierarchy.entity.ts), [typeorm-hierarchy.repository.ts](../../../libs/database/src/repositories/typeorm-hierarchy.repository.ts), [hierarchy.service.ts](../../../apps/api/src/modules/masters/hierarchy.service.ts), `hierarchy.controller.ts`), is wired in [app.module.ts](../../../apps/api/src/app.module.ts) (lines 239, 240, 386, 459), but has **no migration** creating the tables and is **not registered** in [data-source.ts](../../../libs/database/src/data-source.ts). Any endpoint hit crashes at runtime. This code is to be deleted before Sprint 7 work begins.

`TopologyNode` becomes one of the most architecturally protected primitives in the platform because future capabilities — contamination tracing, hotspot detection, APQR, maintenance localisation, energy intelligence, operational heatmaps, AI anomaly clustering, digital twins — all anchor spatially. Any parallel hierarchy fragments the graph and destroys these capabilities.

## Decision 1 — `TopologyNode` is the canonical operational hierarchy

There is exactly **one** operational hierarchy in the platform. It is [`TopologyNode`](../../../libs/domain/src/topology.ts). Six node types with strict depth ordering:

| Depth | Node type | Semantic in pharma | Semantic in healthcare | Semantic in packaging / FMCG |
| --- | --- | --- | --- | --- |
| 0 | `Enterprise` | Corporate parent | Hospital group | Holding company |
| 1 | `Site` | Plant address | Hospital campus | Factory address |
| 2 | `PlantHospital` | Production plant inside a multi-plant site | Hospital building | Factory building |
| 3 | `Building` | Block / wing | Wing / department | Block |
| 4 | `LineWardUnit` | Production line | Ward / unit | Packaging line |
| 5 | `Zone` | Room / bay / area within a line | Bay / room | Cell / station |

Depth ordering is enforced in code by `TOPOLOGY_NODE_DEPTH` ([libs/domain/src/topology.ts](../../../libs/domain/src/topology.ts)). A child's depth must be **strictly greater than** its parent's. Two nodes at the same depth are never in a parent/child relationship.

The standalone `Site` aggregate ([site.entity.ts](../../../libs/database/src/entities/site.entity.ts)) is retained as the **front-door** for site-level metadata (address, geofence, contact, operating hours, `SiteType`). A `TopologyNode` row with `nodeType: Site` mirrors the standalone `Site` by ID (same primary key). All operational queries route through `TopologyNode`; site-detail screens read from the standalone `Site` aggregate. This dual representation is a deliberate compromise — refactoring `Site` into `TopologyNode` attributes is a future ADR.

## Decision 2 — Materialised path is mandatory

Every `TopologyNode` row carries `materializedPath: string` — `/` delimited ancestor IDs **including** this node, e.g. `/site-1/plant-2/bldg-A/line-4/zone-room-501`. Indexed (`idx_topology_node_materialized_path`) for fast subtree queries (`materialized_path LIKE '/site-1/%'`).

**Ancestor derivation rule:** the chain from any node to the root is derived from `materialized_path`. No denormalized `siteId`, `buildingId`, `lineId`, `zoneId` columns on `TopologyNode` itself; the path is the index.

**Update rule:** moving a node updates its `materialized_path` and the path of every descendant, in a single transaction. The pure helpers in [libs/domain/src/topology.ts](../../../libs/domain/src/topology.ts) provide subtree-rewrite logic; the repository wraps in a transaction.

## Decision 3 — Anchor rule for operational records (single source of truth)

Every operational or regulated record anchors to the topology and equipment with **exactly two** optional fields:

- `topologyNodeId?: string` — FK to the **most specific** `TopologyNode` available. A Line Clearance record on a tablet-press line carries the `Zone` ID for the press room; a Changeover that affects an entire building carries the `Building` ID.
- `assetId?: string` — FK to the equipment ([`Asset`](../../../libs/database/src/entities/asset.entity.ts)) when the record is tied to a specific machine.

**Strictly forbidden:** parallel FK columns named `siteId`, `plantId`, `buildingId`, `areaId`, `lineId`, `wardId`, `unitId`, `zoneId`, `roomId`, `bayId`, `cellId`, `stationId`, or any other depth-specific FK on a regulated or operational record. The ancestor chain is **derived** from `topology_node.materialized_path` at query time (a single indexed `LIKE` is fast). Adding parallel FKs creates synchronisation drift, FK sprawl, semantic ambiguity, and inability to evolve the hierarchy without schema migrations.

**Exception:** [`Site`](../../../libs/database/src/entities/site.entity.ts), [`Asset`](../../../libs/database/src/entities/asset.entity.ts), and [`AssetTransferLog`](../../../libs/database/src/entities/asset.entity.ts) (`fromSiteId`, `toSiteId`) keep their existing `siteId` columns because:
- Site is the front-door aggregate with its own non-topology metadata.
- Asset-to-site is queried so often that a direct FK is justified.
- `AssetTransferLog` is an event log of specific site moves — semantically a site-level operation.

All other operational and regulated aggregates use `topologyNodeId + assetId` only.

## Decision 4 — `Asset` is the equipment leaf

[`Asset`](../../../libs/database/src/entities/asset.entity.ts) is the equipment-level aggregate. It carries:

- `siteId` (direct FK to Site, retained per Decision 3 exception)
- `parentAssetId` (self-reference for assemblies / sub-assets)
- `categoryId` (asset classification — defines required skills, calibration rules, etc.)
- No `topologyNodeId` column directly. Instead, the topology containment is resolved via `TopologyNodeRepository.findContainingAsset(tenantId, assetId)` which returns the deepest topology node containing the asset. The relationship is stored as `topology_node_asset` (link table; planned in Sprint 8 as needed) or via a topology-node attribute JSON — final shape decided at Sprint 8 schema review.

**Components** ([ComponentEntity](../../../libs/database/src/entities/asset.entity.ts)) are sub-asset breakdowns and inherit their parent asset's topology containment.

## Decision 5 — `Batch` and `ProductionRun` are distinct aggregates

[`ProductionRun`](../../../libs/database/src/entities/production-run.entity.ts) (existing) is an **OEE / manufacturing-execution** entity: pieces produced, scrap rate, cycle time, shift, operator, asset, status (`running | completed | cancelled`).

`Batch` (new in Sprint 7 stub) is a **pharma-GxP / regulated identity** entity: `batchNumber`, `productCode`, `productId`, `status`, `manufacturingDate`, `expiryDate`, `batchSize`, `siteId`, `topologyNodeId?`.

They are **not merged.** Reasons:

- Non-pharma manufacturing tenants use `ProductionRun` and may never need `Batch`.
- Pharma tenants require `Batch` regardless of OEE tracking.
- OEE semantics (scrap, cycle time) differ from compliance semantics (release status, deviations, genealogy).
- A single `ProductionRun` may cover multiple `Batch`es (continuous tablet compression with mid-run batch switch) — and vice versa, a long `Batch` (granulation campaign) may span multiple `ProductionRun`s.

**Linking:** Sprint 8+ adds an optional `production_run.batch_id` and / or `batch_production_run_link` table once the LC pilot validates the cardinality. **Do not** force a 1:1 link in Sprint 7.

## Decision 6 — `Batch ↔ Asset` is many-to-many

A pharma batch typically uses multiple machines (granulator → blender → compression press → coater → packaging line). The Sprint 7 stub adds `batch_asset_link` (id, tenantId, batchId, assetId, role, startedAt, endedAt) so the batch can declare which machines participated and in what role. Sprint 8+ may extend `role` from a free-text column into an enum.

## Decision 7 — Tenant isolation extends to all topology nodes

Every `TopologyNode` row carries `tenantId` (enforced by `BaseTenantEntity` inheritance). Cross-tenant topology queries are forbidden. The materialized path encodes ancestor IDs that are themselves tenant-scoped; cross-tenant joins via path string-matching are impossible because IDs are tenant-unique UUIDs.

This is the same invariant as [ADR-0006](ADR-0006-tenant-isolation.md); restated here because the topology is the substrate every other operational entity hangs off.

## Decision 8 — Dead-code cleanup before Sprint 7

The legacy `site_section / site_location / site_zone` hierarchy is deleted. Specifically:

- Delete [libs/database/src/entities/hierarchy.entity.ts](../../../libs/database/src/entities/hierarchy.entity.ts)
- Delete [libs/database/src/repositories/typeorm-hierarchy.repository.ts](../../../libs/database/src/repositories/typeorm-hierarchy.repository.ts)
- Delete [libs/domain/src/hierarchy.repository.ts](../../../libs/domain/src/hierarchy.repository.ts)
- Delete [apps/api/src/modules/masters/hierarchy.service.ts](../../../apps/api/src/modules/masters/hierarchy.service.ts)
- Delete `apps/api/src/modules/masters/hierarchy.controller.ts`
- Remove `HierarchyController` + `HierarchyService` imports and registrations from [apps/api/src/app.module.ts](../../../apps/api/src/app.module.ts) (lines 239, 240, 386, 459)
- Remove any `HIERARCHY_REPOSITORY` token export if present

No data migration is needed because no migration created the tables and no data exists. This is dead code, not legacy data.

This cleanup is documented here so future engineers reading `git blame` understand why these files vanished.

## Decision 9 — Adding a new node type requires an ADR-revision

`TopologyNodeType` is closed-set. Adding a node type (e.g., `Floor` between `Building` and `LineWardUnit`, or `Cell` below `Zone`) requires:

1. An ADR-revision PR updating this ADR's depth table.
2. A migration that updates `materialized_path` for affected nodes.
3. A re-validation pass on `TOPOLOGY_NODE_DEPTH` ordering.

This is a guardrail against ad-hoc hierarchy expansion that fragments the operational graph.

## Decision 10 — No parallel hierarchies

Any new feature that needs hierarchical / spatial context uses `TopologyNode`. Building a parallel `floors` / `production_areas` / `cleanroom_classes` table is forbidden unless the data is semantically orthogonal (e.g., **cleanliness class** is an attribute *of* a `Zone`, not a separate hierarchy — store it in `topology_node.attributes`).

When in doubt: it goes in `topology_node.attributes` (JSONB) or in a side-table keyed by `topology_node_id`. Never a new hierarchy.

---

## Domain map (high-level relationships)

```text
                              Enterprise / Site (top of topology)
                                        │
                            ┌───────────┴────────────┐
                            │ TopologyNode subtree   │
                            │  Plant → Building →    │
                            │  Line → Zone           │
                            └───────────┬────────────┘
                                        │ topologyNodeId?
                                        │
   ┌────────────────┬────────────────┬─┴──────────────┬────────────────┬──────────────────┐
   ▼                ▼                ▼                ▼                ▼                  ▼
WorkOrder       Asset           Batch        ProcessWorkflow      Deviation         EvidenceRecord
   │ assetId    │ siteId        │ batchAssetLink      │ definitionVersionId         │ parentRecordId
   │            │ parentAssetId │                     │ batchId                     │
   │            │ categoryId    │                     │ topologyNodeId?             │
   │            ▼               │                     │ assetId?                    │
   │       Component            │                     │                             │
   │       (sub-asset)          │                     │                             │
   │                            │                     │                             │
   ▼                            ▼                     ▼                             ▼
WoTask                    ProductionRun         StageInstance              Append-only audit ledger
   │                            │                     │                             ▲
   ▼                            ▼                     ▼                             │
TaskHistory               OEE / Throughput       GateApprovalEvent ──────────────────┘
                                                      │
                                                      ▼
                                                 Identity audit (SignatureChallenged /
                                                                  SignatureCompleted)
```

Key relationships locked by this ADR:

- Every operational / regulated record anchors via **`topologyNodeId + assetId`** (Decision 3).
- **`Batch ↔ Asset`** is many-to-many (Decision 6).
- **`Batch ≠ ProductionRun`** — distinct aggregates with optional link (Decision 5).
- `WorkOrder` keeps `assetId` and `siteId` as direct FKs (Decision 3 exception).
- `Asset.parentAssetId` is the only allowed self-hierarchy and is bounded to equipment / component decomposition.

---

## Strictly forbidden

- Creating a new hierarchy table (`floors`, `production_areas`, `cleanrooms`, etc.) parallel to `TopologyNode`.
- Adding `siteId`, `plantId`, `buildingId`, `areaId`, `lineId`, `wardId`, `unitId`, `zoneId`, `roomId`, `bayId`, `cellId`, `stationId` FKs to a regulated or operational record (except the documented exceptions in Decision 3).
- Adding a `TopologyNodeType` enum value without an ADR-revision (Decision 9).
- Merging `Batch` and `ProductionRun` (Decision 5).
- Storing tenant-cross-references in `materialized_path` or in attributes — every path component is a tenant-scoped ID.

---

## Alternatives considered

- **Continue adding `areas` and `lines` lightweight tables (the original Sprint 7 plan).** Rejected — duplicates existing `TopologyNode` infrastructure, fragments the operational graph, creates two sources of hierarchical truth.
- **Migrate `Site` into `TopologyNode` immediately and drop the standalone aggregate.** Rejected for v1 — `Site` carries non-topology metadata (geofence, contact, operating hours, address) and is queried by many existing modules. Keep both representations linked by ID; defer full merge.
- **Adopt a graph database (Neo4j) for the operational topology.** Rejected — PostgreSQL with materialized path handles current scale comfortably; introducing Neo4j adds an operational dependency without proportional value. Revisit if cross-tenant operational analytics or multi-hop pattern queries become bottlenecks.
- **Use `ltree` PostgreSQL type instead of materialized path string.** Considered — `ltree` is faster for path operations and supports GiST indexes, but requires a PostgreSQL extension and changes the repository code surface. Acceptable as a future optimisation if profiling shows path scan bottlenecks; not worth changing now.

---

## Consequences

**Positive**
- Single operational graph — every spatial query has one source of truth.
- Future capabilities (contamination tracing, hotspot detection, APQR, AI clustering) anchor to the same substrate from day one.
- Ancestor chain queries are O(1) index lookups via materialized path.
- Multi-vertical naming (pharma, healthcare, packaging) handled by a single hierarchy with semantic overloading per industry — no industry-specific hierarchy code.
- Adding a new operational module is "add `topologyNodeId + assetId` to the aggregate" — done.
- Dead-code cleanup removes ~5 source files + 4 wiring lines without risk.

**Negative / Costs**
- `Site` exists in two representations (standalone aggregate + `TopologyNode` mirror). Engineers must learn this. Mitigation: this ADR documents it; future ADR-revision merges them when the cost is justified.
- Operational records use `LIKE` against `materialized_path` for ancestor queries. Acceptable performance with the existing index; revisit if profiling shows it as a hot path.
- Closed-set `TopologyNodeType` is rigid; adding a level requires an ADR. Intentional friction to prevent uncoordinated growth.

---

## Enforcement

- Schema review: any migration adding a new hierarchical table is rejected. Any migration adding `siteId / plantId / buildingId / areaId / lineId / zoneId / roomId` columns to a regulated or operational record (outside the Decision 3 exceptions) is rejected.
- Code review: any new entity that needs spatial context uses `topologyNodeId + assetId`. PRs that introduce parallel hierarchy FKs are blocked.
- Lint rule (planned): forbid `import` of the deleted `hierarchy.entity.ts` / `hierarchy.repository.ts` / `hierarchy.service.ts` — these files must not be re-introduced.

---

## Future work (not in scope of this ADR; tracked for later)

These items are known but deliberately deferred until the Line Clearance pilot (Sprint 8) reveals real-world need. Adding them now is premature platformization.

### Topology stability guarantees

When equipment moves between rooms / lines (relocation, refurbishment, retirement), the historical anchor must remain reproducible for audits and investigations. Future decisions to formalise:

- `TopologyNode.id` is immutable — moves create a new node and a `MovedTo` event, never reassign IDs.
- `TopologyNodeMoveEvent` audit row for any `parentId` change, including before/after `materialized_path`.
- Regulated records bound to a `topologyNodeId` resolve to the **historical** path at the time of the record, not the current path — replay-time ancestor derivation uses `trustedOccurredAt` to pick the path snapshot.
- `topology_node_history` table (planned) snapshots path changes for audit replay.

Promote to its own ADR (or revise this one) when the first equipment relocation or contamination-trace investigation requires it. Critical for APQR / RCA at scale.

### Operational context resolution rules

Analytics, dashboards, and AI consumers will need consistent rules for "given a Deviation with `topologyNodeId = zone-X`, what Site / Plant / Building / Line is it reported against?" Future ADR formalises:

- Default rollup: walk `materialized_path` from leaf to root; the first node of each `TopologyNodeType` ancestor is the canonical answer.
- Multi-tenancy: tenant-configurable rollup overrides (e.g., some pharma tenants want all reporting at `LineWardUnit` granularity; others at `Building`).
- API contract: a single `resolveOperationalContext(topologyNodeId, asOf?: Date)` helper used by analytics, never re-implemented in consumers.

Defer until the analytics layer is built (Sprint 11+).

---

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised pre-existing `TopologyNode` as canonical, locked anchor rule (`topologyNodeId + assetId`), distinguished `Batch` from `ProductionRun`, and documented dead-code cleanup. |
