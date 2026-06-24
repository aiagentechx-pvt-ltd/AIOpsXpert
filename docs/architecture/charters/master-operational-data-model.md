# Charter — Master Operational Data Model (Sprint 7 Week 0)

- **Status:** Working charter during Sprint 7. Binds the entity surface ships in Sprint 7. Promotes to a new ADR (or extension of [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md)) only if Sprint 7 reveals an architectural decision not already captured.
- **Date:** 2026-05-26
- **Anchor ADRs:** [ADR-0001](../decisions/ADR-0001-regulated-process-workflow.md), [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md)

---

## Purpose

Lock the canonical operational entity model used by Sprint 7's vertical slice. Bridges between [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md) (canonical topology, accepted) and the actual Sprint 7 schemas. This charter prevents schema-time drift while keeping the document overhead minimal.

## Locked decisions

1. **`TopologyNode` is the canonical operational hierarchy.** No new `areas`, `lines`, `rooms`, `floors`, `plants`, or `buildings` tables. The six-level type ladder (`Enterprise → Site → PlantHospital → Building → LineWardUnit → Zone`) covers every spatial semantic needed by Sprint 7.

2. **Operational and regulated records anchor via `topologyNodeId? + assetId?`** — per [ADR-0001](../decisions/ADR-0001-regulated-process-workflow.md) Principle B (patched) and [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md) Decision 3. Parallel depth-FKs (`siteId`, `lineId`, `zoneId`, `roomId`, `buildingId`, `areaId`) on a regulated aggregate are forbidden. Ancestor chains derive from `topology_node.materialized_path` in one indexed query.

3. **`Batch` (new, Sprint 7 stub) is distinct from `ProductionRun` (existing).**

   | | `Batch` (new) | `ProductionRun` (existing) |
   | --- | --- | --- |
   | Purpose | Pharma GxP regulated identity | OEE / manufacturing execution |
   | Key columns | `batchNumber`, `productCode`, `productId`, `status`, `manufacturingDate`, `expiryDate`, `batchSize`, `siteId`, `topologyNodeId?` | `assetId`, `siteId`, pieces produced, scrap, cycle time, shift, operator |
   | Lifecycle | open → in production → released → archived | running → completed/cancelled |

   They do not merge. An optional `production_run.batch_id` link is deferred to Sprint 8+ once cardinality is understood (a long Batch may span many ProductionRuns; a continuous ProductionRun may switch Batches mid-run).

4. **`Batch ↔ Asset` is many-to-many** via `batch_asset_link` (`id`, `tenantId`, `batchId`, `assetId`, `role`, `startedAt?`, `endedAt?`). Pharma batches use multiple machines sequentially.

5. **Existing standalone `Site` aggregate retained** alongside its `TopologyNode` mirror (per [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md) Decision 1). Both queryable; merge deferred.

6. **No CAPA, no Deviation, no full BMR/BPR/genealogy in Sprint 7.** Stubs only — `Deviation` aggregate ships Sprint 9, CAPA later. `Batch` is the stub shape only.

## Sprint 7 entity surface (authoritative)

New tables introduced in Sprint 7:

- `batches` (stub per locked decision 3)
- `batch_asset_link`
- `workflow_definitions`, `workflow_definition_versions`
- `definition_overlay` (table only; no UI writes in Sprint 7)
- `process_workflow_instances`, `stage_instances`, `gate_approval_events`
- `process_workflow_audit` (append-only with chain-of-custody)
- `evidence_records`
- `line_clearance_records` (Wave 2)

Explicitly **not** introduced:

- `areas`, `lines`, `rooms`, `plants`, `buildings` (use `TopologyNode`)
- `deviations` (Sprint 9)
- `capa` (post-pilot)
- `batch_genealogy`, `batch_yield`, `batch_dispensing`, `batch_sampling`, `batch_release_record` (post-pilot)
- `production_run.batch_id` link column (Sprint 8+)
- New audit-of-audit tables (Sprint 10+)

## Tenant isolation

Every new table carries `tenant_id` (inherited via `BaseTenantEntity`). Every repository method takes `tenantId` as first parameter (per [ADR-0003](../decisions/ADR-0003-repository-pattern.md)). Cross-tenant joins are forbidden.

## Promotion criteria

Promote charter content to a new ADR (or revise [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md)) only if Sprint 7 reveals a **new** architectural invariant that doesn't already live in [ADR-0001](../decisions/ADR-0001-regulated-process-workflow.md) or [ADR-0017](../decisions/ADR-0017-canonical-operational-topology.md). Routine schema decisions stay in this charter or in code review notes.

---

*Charter author: Founder + PM. Sprint 7 binding scope.*
