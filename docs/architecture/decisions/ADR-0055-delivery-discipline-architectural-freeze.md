# ADR-0055 — Delivery Discipline & Architectural Freeze

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Platform-wide delivery process and a freeze on new architecture for 8-12 weeks after Layer 1 ships
- **Related:** [ADR-0037](ADR-0037-single-deployable-role-differentiated-scaling.md) through [ADR-0054](ADR-0054-foundational-entities-mo-timeline-cost.md), [ADR-0045](ADR-0045-product-principles-and-ai-readiness.md)

---

## Context

Two CTO/SAP-MAANG product reviews of the warehouse-expansion design (ADR-0037–0054) rated the architecture 8.8 → 9.4/10 ("excellent architecture; the fix was sequencing, not design") and granted conditional approval, then a final review raised it to 9.8/10 with full sign-off. The design is roughly 70-80% of a Manufacturing Operating System; built all at once by a 1-5 engineer team it had a 60-70% chance of missing production in 12 months. The risk identified was never the architecture — it was building ahead of validated usage. This is the final ADR in the series and closes it with an explicit delivery process and freeze.

## Decision

**The architecture (ADR-0037–0054) is frozen as written.** Sequencing is restructured from parallel phases into four customer-gated layers — build a layer, ship it, validate real usage, then unlock the next. Never build ahead of the gate.

**Cross-cutting non-negotiables, every layer:**
- **Toyota UX, not SAP UX (P0):** every operator action is SCAN → CONFIRM → DONE, ≤3 taps, <10 seconds. If a warehouse/shop-floor task can't be done in 3 taps, it isn't done.
- **Three foundational entities ship their schema in Layer 1** even though their rich features come later — `ManufacturingOrder`, `TimelineEvent`, `CostSnapshot` (ADR-0054) — so everything attaches to the right spine from day one.
- **AI maturity ladder, no level-skipping:** Data → Events → KPIs → Recommendations → Execution → Autonomous (ADR-0045).

**The four layers:**

| Layer | Goal | Build | Gate to next |
|---|---|---|---|
| **1 — System of Record** (P0, Q1) | Make factories stop using Excel | Material, MaterialVariant, WarehouseLocation, StockLot, StockMovement, Vendor, PurchaseOrder, DispatchOrder; receive/putaway/pick(simple)/transfer/dispatch/consume/return; the five P0 dashboards; ADR-0054 schema; WorkCenter master (ADR-0053). Then stop. | `SystemOfRecordValidated` (below) |
| **2 — System of Control** (P1, Q2) | Tighten control once usage is proven | BOM + ManufacturingOrder features, MaterialAllocation, SubStores, ATP, FEFO, Freeze, Cycle Count, ABC/XYZ, Reorder | a pharma customer exists |
| **3 — System of Quality** (P2, Q3) | Pharma/regulated readiness | Quality, Inspection, Deviation, CAPA | 100k+ movements/month |
| **4 — System of Optimization** (P3, Q4+) | AI on real data | AI Assist (NL search, summaries) → Predictions → Recommendations → later Digital Twin/Scenario Sim | — |

**Revised module priority:** Warehouse → BOM/MO → Procurement → Dispatch → Quality → (Visitor last). The real dependency chain is BOM → MaterialAllocation → Procurement → Consumption → Production → Dispatch. Visitor Management is out of the 12-month critical path and is built opportunistically after Layers 1-3, never ahead of warehouse/quality.

**`SystemOfRecordValidated` is a measured PMF metric, not a customer headcount** — counting signed-but-inactive logos invites premature Layer-2 building:

```
SystemOfRecordValidated =
    distinctCustomersLive   >= 2
 && dailyActiveUsers / registeredUsers >= 0.80
 && dailyStockMovements    >= 100
 && consecutiveWeeksMeetingAbove >= 4
```

All four must hold for 4 continuous weeks. Layer-3 gate stays "a pharma customer exists"; Layer-4 gate stays "≥100k movements/month."

**Layer 1 success definition (the north star) — all six must hold, not just adoption:**

| Dimension | Target |
|---|---|
| Adoption | ≥2 live customers, ≥80% DAU/registered, ≥100 movements/day, sustained ≥4 weeks |
| Operational | ≥95% of transactions scan-driven, <5% manual entries |
| Performance | P95 API <300ms, page load <2s, barcode scan <1s, search <500ms |
| User Experience | ≥95% of tasks ≤3 taps, ≥95% of tasks <10 seconds |
| Data Integrity | 0 duplicate movements, 0 negative stock, 0 orphan lots, 0 broken MO chains |
| System Reliability | 99.5% uptime, 0 data loss, 0 deadlocks, 0 blocking bugs |

12-month win condition: a customer runs Receive RM → Store → Allocate → Produce FG → QC FG → Dispatch → see Profit Variance with no Excel.

**Pilot Council.** A standing 30-minute weekly meeting with five real operators (plant manager, warehouse operator, production supervisor, QA manager, maintenance engineer) whose recurring question is "which screen annoyed you most this week?" — replaces founder assumptions with operator truth, formalized from Layer 1, week 1.

**Plant Templates.** Onboarding is Choose Template → Edit → Go Live, not "configure 200 settings." A template per vertical (General Manufacturing, Apparel, Pharma API, Pharma Drug Product) seeds, in one step, that vertical's MaterialCategories, default BOM/QC settings, FEFO on/off, inspection-definition templates, dashboards, and KPI set. Not new architecture — composes the per-vertical seeds each module already plans, bundled at tenant onboarding.

**Architectural Freeze.** Once Layer 1 is live, these foundations are frozen — additive changes only, no breaking changes:
- `TopologyNode` (ADR-0017)
- `StockMovement` (ADR-0038)
- `MaterialMaster` (ADR-0038)
- `TimelineEvent` (ADR-0054)
- `ManufacturingOrder` (ADR-0054)

Breaking changes to these require a formal ADR revision and a migration plan; in the freeze window they are simply not allowed. **ADR-0055 is the last new ADR for 8-12 weeks unless a real pilot customer demands one.**

**Naming.** The product is positioned as a Manufacturing Operating System (MOS), not an "ERP." "ERP" in this and prior ADRs refers only to the incumbents (SAP/Oracle) being deliberately not imitated — never to AIOpsXpert itself.

**The moat:** mobile-first, operator-first, explainable engines, human-readable data, no consultants, deterministic systems, progressive capability unlocks. Moat-pillar test: every future feature must answer "which moat pillar does this strengthen?" — if zero, reject it.

**Execution governance:**
- **80/20 rule:** every sprint is ≤80% build, ≥20% observe (Pilot Council, analytics, logs, heatmaps, operator feedback).
- **Feature Graveyard** (`feature_graveyard.md` at repo root): every new idea goes here first (Idea · Requested By · Date · Pain Solved · Priority · Status · Reason Deferred) — the firewall against ad-hoc architecture growth.
- **2-Customer Rule:** nothing is promoted out of the graveyard unless 2 customers asked for it, or 1 paying customer requires it.
- **Architecture Debt Budget:** ≤10% of engineering effort per quarter on refactors/renames/tech-debt; ≥90% on customer value.
- **12-month ban list** (explicitly not built — Year 3+ problems): Digital Twin, AI Agents, Autonomous Operations, LLM Copilot, MRP Optimizer, Supplier Marketplace, Finance Module, HR Module, Generic Workflow Builder, Rule Builder, Chatbot-everywhere. Any of these reaching a sprint board before the Layer-4 gate is a process failure.

**Final directive:** stop designing, ship Layer 1. An hour on a hypothetical ADR-0056 is lower-ROI than an hour building Receive/Putaway/Pick/Transfer/Dispatch/Stock Dashboard. That sequence is the product; everything else is a future unlock.

## Alternatives considered

- **Build all of ADR-0037–0054 in parallel/at once.** Rejected by both CTO reviews — 60-70% chance of missing production in 12 months for a 1-5 engineer team; the architecture was sound but the sequencing wasn't.
- **Gate Layer 2 on signed-customer count alone.** Rejected per the second review — signed-but-inactive logos invite premature building; the `SystemOfRecordValidated` formula gates on measured usage instead.
- **No formal freeze; keep adding ADRs as ideas arise.** Rejected — this is exactly the continuous-foundation-rewrite pattern that sinks year-2 platforms; a stated freeze plus the Feature Graveyard's 2-Customer Rule is the deliberate counter-measure.

## Consequences

**Positive**
- A team of 1-5 engineers has an unambiguous, gated build order instead of an unsequenced 70-80%-of-an-MOS backlog.
- The freeze and graveyard create a structural defense against scope creep and premature architecture.

**Negative / Costs**
- Real, valuable features (Visitor Management, CAPA, full QC, AI features) are deliberately delayed behind gates even when technically ready to build — an intentional cost in exchange for shipping discipline.

## Enforcement

- No ADR-0056+ may be written until either a real pilot customer requires it, or 8-12 weeks have elapsed since Layer 1 went live — whichever is later.
- Any feature idea must first land in `feature_graveyard.md`; it may only be promoted into a sprint under the 2-Customer Rule.
- Pull requests that modify `TopologyNode`/`StockMovement`/`MaterialMaster`/`TimelineEvent`/`ManufacturingOrder` in a breaking way are rejected unless accompanied by a formal ADR revision and migration plan.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session, per 1st and 2nd CTO/PO review) | Closed the ADR-0037–0055 series with the customer-gated 4-layer delivery process and the architectural freeze. |
