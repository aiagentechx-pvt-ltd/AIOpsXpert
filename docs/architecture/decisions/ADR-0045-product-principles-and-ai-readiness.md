# ADR-0045 — Product Principles (Avoiding SAP/Oracle-Class Pain Points) and AI-Readiness

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Platform-wide — every module built from this date forward, not just Warehouse
- **Related:** [ADR-0037](ADR-0037-single-deployable-role-differentiated-scaling.md) through [ADR-0044](ADR-0044-stock-reconciliation-audit-and-freezing.md), [2026-industrial-ai-vision.md](../../business/2026-industrial-ai-vision.md)

---

## Context

The founder set an explicit, durable mandate: build like a MAANG/SAP-level product owner who has studied real end-user complaints about giant ERP systems and is deliberately resolving them — not matching their feature set, avoiding their failure modes. Separately, the founder shared AIAGENTECHX's "2026 Industrial AI Shift" positioning for AIOpsXpert (an AI-native Think→Predict→Recommend→Act→Learn layer, 2026-2030 roadmap from AI Assist to Autonomous Operations) and asked that current design work be ready for it. Both are standing, cross-cutting commitments, not one-off concerns for a single module — hence one ADR rather than burying this inside ADR-0038.

## Decision — Product Principles

Researched against real, current user complaints (G2, Capterra, TrustRadius, SAP Community, Hacker News, pharma-compliance literature). Prioritized P0 (non-negotiable for any module shipped) / P1 (strong default, deviate only with a stated reason) / P2 (aspirational).

| Pri | Pain point (sourced) | What AIOpsXpert does instead |
| --- | --- | --- |
| P0 | "Built for the VP in the demo, not the daily user" | Every module ships from the operator's task backward (mobile-first, QR/scan-driven), not executive-dashboard-first |
| P0 | Reporting requires Excel export because in-app reporting is too confusing/slow | Human-readable enum fields (not numeric codes), a directly-queryable event ledger, no overnight-synced reporting layer |
| P0 | Rigid approval workflows requiring IT/ABAP customization to tweak | Tenant-configurable rules (`AssignmentRule`, `TenantConfig.capabilities`) change behavior via data, not code deploys |
| P0 | Material master setup spans dozens of mandatory screens (MM01/MM02) | `MaterialCategory` defaults make `MaterialMaster` creation a 2-3 field action ([ADR-0038](ADR-0038-warehouse-and-inventory-model.md)) |
| P0 | Materials must be manually "extended" to every plant/storage location | `MaterialMaster` is tenant-global; stock simply appears via `StockLot` wherever first received — no extension step exists |
| P0 | SAP's Variant Configuration/Classification engine is fragile and hard for end users to set up for something as simple as size+color | `MaterialVariant` uses two plain typed columns (`color`, `size`), no generic characteristics/class engine ([ADR-0038](ADR-0038-warehouse-and-inventory-model.md)) |
| P0 | Stock visibility lags behind overnight batch/MRP runs | On-hand is a synchronous projection over the append-only `StockMovement` ledger |
| P0 | GxP/pharma teams on Excel/paper hit ALCOA+ failures, missing certs found only at inspection, no who-did-what traceability | Append-only audit ledger platform-wide, `Batch` GxP fields captured at point of action, mobile-first field capture removes the transcription gap |
| P1 | No easy bulk/batch actions | Every list-style screen/API must support multi-select bulk actions as a first-class requirement |
| P1 | Per-user licensing penalizing warehouse/field/occasional users | Role model must not assume every user is an expensive named seat |
| P1 | Performance degrades as customization grows | Tenant behavior lives in configuration data, not per-tenant code forks |
| P1 | Manual data entry needing "both mouse and keyboard" | Mobile/QR/barcode-first capture for repetitive operational entry |
| P1 | Even modern visitor-management tools get cited for clunky mobile apps, notification spam, confusing config | Applies directly to Visitor Management ([ADR-0040](ADR-0040-visitor-management-model.md)): minimal config surface, conservative notification defaults |
| P2 | Forced cloud updates causing retesting burden | Keep migrations additive/backward-compatible (already this codebase's convention) |

Sources: SAP S/4HANA and SAP Extended Warehouse Management reviews (Capterra, G2), Oracle E-Business Suite and Oracle SCM Cloud reviews (TrustRadius), SAP Community variant-configuration threads, "Why Does Enterprise Software Suck?" (Medium), Hacker News discussion on enterprise UX, visitor-management software reviews (G2), pharma GxP compliance pain-point literature.

## Decision — AI-Readiness Against the 2026-2030 Vision

**Almost none of the AI vision should be built now.** For a 1-5 person, pre-launch team, building agentic execution or a natural-language ops layer before the transactional substrate exists would be building the penthouse before the foundation. The correct move is to confirm the foundation doesn't block that future, and make only the changes that are nearly free today but expensive to retrofit later.

**Already aligned, confirmed, no change needed:**
- The future "Unified Operational Graph" needs every event to carry consistent linkage — already true: every new entity (`StockMovement`, `MaterialAllocation`, `StockTransferRequest`, `StockCount`) uses the same `tenantId` + `topologyNodeId?`/`assetId?` + `referenceType`/`referenceId` pattern.
- "Scenario simulation" needs deterministic, replayable logic — already required platform-wide for regulated process workflows, and now extended to `libs/warehouse`'s `calculateReplenishmentSuggestion` and picking logic. A simulation is the same engine fed hypothetical inputs.
- "Human-in-the-loop" guardrails map directly onto existing `TenantConfig.capabilities`/`AssignmentRule`/approval-status-field patterns. A future AI agent becomes another caller of the same application services, gated by the same thresholds.
- Actor identity for future AI-initiated actions needs no schema change today — `BaseTenantEntity.createdBy?`/`updatedBy?` (`libs/database/src/entities/base.entity.ts:27,30`) are already plain optional strings.

**Explicitly deferred, with the trigger that would justify revisiting:**
- Natural-language query layer — additive on top of the existing `libs/ai`/LLM-router once enough transactional data exists; revisit once Phase (a)-(c) are live.
- Predictive failure/risk scoring, demand forecasting — already has a home (`libs/predictive`, existing ML/anomaly-detection ADRs); this vision doc confirms, doesn't change, that design.
- Agentic/autonomous execution — explicitly a 2029+ item per the vision doc's own roadmap; automating a process before the underlying mechanics are live with real users would mean automating something nobody has validated.
- Continuous close / cross-domain anomaly detection (fraud, duplicate invoices, margin leaks) — needs a financial-transaction data substrate that doesn't exist yet; revisit once billing/invoicing phases are live.
- Digital twin / scenario-simulation UI — the deterministic engines it would call already exist by design; the simulation UI/orchestration layer itself is a 2028+ build.

## Alternatives considered

- **Start building the AI Assist layer (natural-language search, copilot) now, in parallel with the warehouse module.** Rejected — no transactional data substrate exists yet for it to be useful against; sequencing it before Phase (a)-(c) are live would mean building a query layer over an empty database.
- **Defer all AI-readiness consideration until 2027.** Rejected — the cheap forward-compatible properties (graph linkage, determinism, threshold-gated approval) cost nothing extra to build correctly now and are expensive to retrofit later; confirming them now is free.

## Consequences

**Positive**
- Every module built going forward is checked against a named, sourced checklist instead of each engineer/agent re-deriving "what does good enterprise UX look like" from scratch.
- The AI roadmap's eventual needs (graph traversal, deterministic replay, threshold-gated autonomy) are satisfied by the same design discipline already required for other reasons — no separate "AI-readiness tax."

**Negative / Costs**
- None significant — this ADR codifies discipline already being applied, plus explicit, dated deferrals to prevent premature scope creep into the 2027-2030 roadmap.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Codified platform-wide product principles (sourced from real SAP/Oracle/enterprise-software complaints) and the AI-readiness posture against the 2026-2030 vision. |
