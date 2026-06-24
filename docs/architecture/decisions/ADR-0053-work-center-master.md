# ADR-0053 — Work Center Master (Production Lines + Work Locations) as the Operational Spine

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Classification, capacity, and labor-type master data for production lines and work locations
- **Related:** [ADR-0017](ADR-0017-canonical-operational-topology.md), [ADR-0043](ADR-0043-multi-tier-stores-and-internal-replenishment.md), [ADR-0049](ADR-0049-quality-and-inspection-service.md), [ADR-0050](ADR-0050-bill-of-materials-kitting-consumption.md)

---

## Context

The founder asked for a master that connects MMS/maintenance, layout, production planning, and material receiving for production lines (direct employees + machine) and work locations (indirect employees). Exploration confirmed no such master exists today, but `TopologyNode` (with `LineWardUnit` as the canonical production-line depth) is already the spatial spine, `Asset.topologyNodeId` already links machines to their node, and `MaterialAllocation` already anchors to a consuming line's `topologyNodeId`. The gap is a thin classification+capacity profile plus two small anchor consistency fixes — not a new hierarchy.

## Decision

**Decision 1 — A production line and a work location are both `TopologyNode` rows, not new entities.** A production line is a `LineWardUnit` node; a work location/area is a `LineWardUnit` or `Zone` node. The topology tree *is* the plant layout — "layout planning" means arranging topology nodes. Creating a parallel `ProductionLine`/`WorkLocation`/`WorkCenter` hierarchy is forbidden by ADR-0017, the same trap caught and avoided for sub-stores (ADR-0043).

**Decision 2 — One `WorkCenter` profile side-table, keyed 1:1 by `topologyNodeId`**, holds classification and capacity master data (the SAP "Work Center" concept, modeled per ADR-0017's "queryable extension → typed side-table keyed by `topology_node_id`, never JSONB" doctrine — these fields are queried and used in capacity math):

- `topologyNodeId` (PK/FK, 1:1 with the node)
- `workCenterType`: `'production_line'|'work_location'|'qa_lab'|'tool_room'|'packing'|'warehouse_store'|'utility'` (open-set varchar, like `AssetCategory.industryType`)
- **`laborType`: `'direct'|'indirect'`** — the exact distinction asked for: production line is direct labor + machine, work location is indirect labor. Person-level labor classification is deferred (Decision 4).
- `standardRatePerHour?` / `idealCycleTimeSeconds?` — capacity for production planning (meaningful for `production_line`)
- `calendarId?` (FK to existing `BusinessCalendar`) + `availableHoursPerShift?` — reuses the existing calendar rather than inventing a schedule
- `manningRequired?` — headcount the center needs
- `defaultSupplyStoreNodeId?` (FK to a sub-store `TopologyNode`) — the material-receiving connection: which sub-store feeds this line (ties to ADR-0043's replenishment flow)
- `costCenterRef?` (opaque string) — held for future ERP/costing integration; no cost-center entity is built now
- `isActive`

**Decision 3 — The "connects everything" property is the shared `topologyNodeId` anchor**, which mostly already exists; two gap-fixes make it real:
- **MMS/maintenance:** machines are `Asset` rows already linked to their node via `findContainingAsset`. **Gap-fix:** `WorkOrder` currently anchors only `siteId` — add `topologyNodeId?` (additive) so maintenance is line-localizable.
- **Production planning:** **Gap-fix:** `ProductionRun` anchors only `assetId`+`siteId` — add `topologyNodeId?` so a run is attributed to a line, and `WorkCenter.standardRatePerHour`/`availableHoursPerShift`/`calendarId` feed planned capacity. The planning *algorithm* (finite-capacity scheduling/MRP) remains a deferred module; this ADR provides only the capacity master data it will consume.
- **Material receiving:** `WorkCenter.defaultSupplyStoreNodeId` + `MaterialAllocation.topologyNodeId` (ADR-0043) connect received material → feeding sub-store → consuming line.
- **Labor:** direct employees associate with `production_line` nodes, indirect with `work_location` nodes, via the existing workforce `Pool.locationIds`/`WorkerSession`. Low-priority cleanup: document that `Pool.locationIds` values are `topologyNodeId`s.

**Decision 4 — Deferred (named, not built):** a visual floor-plan/shop-floor map with x/y coordinates (the node's `attributes` JSONB can hold coordinates later); a full `Shift` pattern master (the existing `BusinessCalendar` covers available-hours for now); a finance cost-center entity (an opaque ref is held instead); person-level `laborType` on `Designation` (a fast-follow only if costing requires it).

## Alternatives considered

- **A new `ProductionLine`/`WorkCenter` hierarchy entity.** Rejected — directly violates ADR-0017's single-hierarchy rule, the same mistake caught and avoided for sub-stores.
- **Fold `WorkCenter` fields into `TopologyNode.attributes` JSONB.** Rejected — `laborType`, `standardRatePerHour`, and `manningRequired` are queried/used in capacity math, which ADR-0017 mandates as typed columns.

## Consequences

**Positive**
- One spatial spine continues to serve maintenance, production, material flow, and labor — the clearest confirmation yet of ADR-0017's thesis.
- Production lines and work locations get real capacity/labor-type master data with two small additive gap-fixes, not a new subsystem.

**Negative / Costs**
- `WorkOrder`/`ProductionRun` carry both a legacy `siteId`/`assetId` anchor and the new `topologyNodeId?` during the transition — acceptable, additive, no breaking change.

## Enforcement

- Any future "production line" or "work location" concept must be modeled as a `WorkCenter` profile on a `TopologyNode`, never a new entity/hierarchy — review rejects parallel master tables.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved the work-center/production-line/work-location master as a thin profile on the existing topology spine. |
