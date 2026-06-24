# ADR-0046 — Warehouse Analytics, Dashboards & Reports

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Stock-on-hand/valuation, material in/out, bin/zone utilization, expiry/aging, low-stock, accuracy, and the platform KPI catalog
- **Related:** [ADR-0038](ADR-0038-warehouse-and-inventory-model.md), [ADR-0044](ADR-0044-stock-reconciliation-audit-and-freezing.md), [ADR-0007](ADR-0007-observability-contract.md)

---

## Context

The functional-completeness review of the warehouse design found it transaction-complete but insight-incomplete: it modeled movements, lots, counts, and freezes, but never specified the system-of-insight surfaces a plant manager actually opens every morning (stock-on-hand, in/out trends, bin utilization, expiry, low-stock, accuracy). These were explicitly asked for and are also the direct fix for the sourced P0 pain point "reporting requires dumping data into Excel" (ADR-0045).

## Decision

**Reuse the existing dashboard/reporting machinery end-to-end — no new reporting mechanism is introduced.**

1. **Pure aggregation functions** in a new `libs/reporting/src/warehouse.ts`, following the exact pattern of `libs/reporting/src/index.ts` (`calculateMTTR`, `summarizeEnergy`) and `libs/reliability/src/reliability.engine.ts`: functions take pre-fetched row arrays and return named metric objects, zero I/O, unit-tested without mocks.
2. **A `WarehouseAnalyticsService`** mirroring `apps/api/src/modules/dashboard/dashboard.service.ts`: parallel repository queries → pure aggregation function → `CacheService` (key `warehouse-analytics:{tenantId}:{...}`, TTL like `dashboardMetrics`, invalidated on stock movement) → typed DTO.
3. **Endpoints mirroring the OEE module trio** (`oee.controller.ts`'s `summary`/`trend`/`benchmark`): `GET /warehouse/analytics/stock-on-hand`, `/material-flow`, `/utilization`, `/expiry`, `/aging`, `/low-stock`, `/accuracy`, all `from`/`to`/`groupBy`/`warehouseType`-parameterized and tenant-scoped.
4. **Charts reuse Recharts components** styled like `apps/web/src/components/oee/OeeTrendChart.tsx` on a new `apps/web/src/app/warehouse/analytics/page.tsx`.
5. **Time-series in/out trend** uses plain indexed `date_trunc` GROUP BY on `stock_movement` at pilot scale. The existing TimescaleDB `time_bucket`/continuous-aggregate infrastructure (`typeorm-iot.repository.ts`'s `getAggregates`, `EnableTimescaleHypertables`) is the named scale path if movement volume ever demands it — not built now.

**Dashboard priority (P0 ships with warehouse v1):** Stock on Hand & Valuation, Material In/Out register + trend, Bin/Zone Utilization, Expiry/Shelf-life, Low-Stock/Reorder. **P1 fast-follow:** Stock Aging/Dwell-time, Inventory Accuracy/Variance (from `StockCount`), Consumption/Velocity. **P2 deferred:** ABC/XYZ value classification, dead-stock optimization, carrying-cost analysis (these graduate via ADR-0052 and beyond).

**Full KPI catalog — designed now as named pure functions, implemented per delivery layer** (ADR-0055): Today's Production, OEE (reuse `libs/reliability`), Inventory Value, Inventory Accuracy (from `StockCount`), Stock Aging, Fill Rate, On-Time Dispatch % (from `DispatchOrder`), Supplier Lead Time (from PO receipt timestamps), Material Consumption, Top Delays, Top Downtimes (reuse downtime data), Scrap % (from `scrap` movements, ADR-0047), Yield % (from `ManufacturingOrder.yieldPercent`/`CostSnapshot`, ADR-0054). Defining every KPI's pure function now, even if its UI ships later, avoids re-architecting reporting mid-flight. This is also AI-readiness Level 2 (ADR-0045/ADR-0055).

## Alternatives considered

- **A new BI/reporting subsystem (separate query layer, overnight ETL into a reporting schema).** Rejected — this is the literal SAP/Oracle batch-reconciliation pain point ADR-0045 names; on-hand and movement data must stay synchronous with the ledger.
- **Per-dashboard ad-hoc SQL in controllers.** Rejected — breaks the established pure-function/unit-testable engine pattern and would duplicate aggregation logic across endpoints.

## Consequences

**Positive**
- Every dashboard is queryable live data, never a stale batch extract — directly satisfies the sourced "Excel dumping" complaint.
- KPI functions are unit-testable in isolation and reusable across web, future mobile, and future AI/NL query layers.

**Negative / Costs**
- `date_trunc` GROUP BY on `stock_movement` is not pre-aggregated; acceptable at pilot scale, with a named, already-built scale path (TimescaleDB) if volume grows.

## Enforcement

- New warehouse metrics must be added as named pure functions in `libs/reporting/src/warehouse.ts` with unit tests — ad-hoc aggregation queries inside controllers/services are rejected in review.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Resolved warehouse analytics/dashboard/KPI architecture as the functional-completeness review's first gap-fill. |
