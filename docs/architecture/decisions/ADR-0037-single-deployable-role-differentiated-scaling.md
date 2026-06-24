# ADR-0037 — Single Deployable, Role-Differentiated Scaling

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Backend and frontend deployment topology for the platform-wide rename (`aiagentechx-mms` → AIOpsXpert) and the manufacturing-ops scope expansion (RM sourcing, warehouse, FG dispatch, visitor management)
- **Related:** [ADR-0002](ADR-0002-layered-architecture-framework-independence.md), [ADR-0003](ADR-0003-repository-pattern.md), [ADR-0008](ADR-0008-llm-provider-abstraction.md)

---

## Context

AIOpsXpert is expanding from a Maintenance Management System into an end-to-end manufacturing-ops platform (RM sourcing → RM warehouse → production → FG warehouse → FG dispatch, plus Visitor Management). This is the kind of scope growth that invites a reflexive move to microservices and micro-frontends. The team is **1-5 engineers**, the product is **pre-launch / pilot tenants only**, and the codebase is already an Nx modular monolith with strict layering (pure business engines, domain repository interfaces, a pluggable event bus already supporting Kafka) — i.e., it was already built so that service extraction *would be cheap later*, specifically so it does not need to happen *now*.

## Decision

**Backend stays one Nx modular monolith** — one `apps/api` deployable, scaled by **pod role**, not by service boundary. The existing `k8s/api-worker.deployment.yaml` vs. `k8s/api.deployment.yaml` split (same container image, differentiated only by `SCHEDULER_ROLE` env var and whether an HTTP listener binds) is the template for scaling any new background-job-heavy workload (warehouse stock-ledger jobs, dispatch ETA jobs, reorder-point scans) — add a pod role, not a new service.

**Frontend stays one Next.js App Router SPA** — new modules (`warehouse`, `procurement`, `dispatch`, `visitors`) are route segments under `apps/web/src/app/`, using the existing shared `libs/ui` design system in-process. No module federation, no single-spa.

**Justification — Conway's Law cuts against splitting, not for it.** Microservices and micro-frontends exist to let independent teams ship independently without contention. A 1-5 person team is one team; there are no team boundaries to mirror into service boundaries. Splitting now buys nothing (no team needs an independent deploy cadence) and costs real things: N deploy pipelines, N observability stacks, distributed tracing across network hops, and the loss of the option value this codebase already paid for by building pure engines and repository interfaces specifically so extraction stays *available, not mandatory*.

**No language/runtime mismatch exists today.** A Python ML training pipeline is referenced in [ADR-0014](ADR-0014-ml-training-pipeline.md) but no Python source exists in the repository yet; `libs/ai` is pure TypeScript. The day that pipeline is actually implemented, it is the one component that should ship as its own container on language grounds — not before.

## Named future triggers (re-evaluate when met, not before)

| Trigger | What gets peeled first | Why this one first |
| --- | --- | --- |
| Team splits into 2+ squads with real ownership lines | Warehouse + RM Sourcing + FG Dispatch, extracted together (they share the stock-ledger engine) | Conway's Law now applies for real |
| A measured scaling hotspot (Prometheus-evidenced, not guessed) dominates the DB connection pool relative to MMS-core | Same as above — warehouse/dispatch is the most likely write-heavy IoT/scan-driven workload | Differential load is the textbook reason to extract |
| Deploy-cadence conflict — fast-iterating logistics vs. slow, GxP-change-controlled regulated core | Warehouse/dispatch extracted so its pipeline is independent of regulated-core release gates | Regulated process workflows (Line Clearance, Batch Release) need slow, audited deploys; warehouse does not |
| A tenant's compliance/data-residency requirement forces network isolation | Whichever module touches that regulated data — likely `healthcare-compliance` + `process-workflow` for that tenant segment | Not warehouse-related, but the most plausible actual forcing function for splitting *something* |
| Visitor Management's public kiosk check-in needs a different security/network posture than the rest of the platform | Extract just the public check-in API behind a separate ingress/WAF policy, not the whole module | Security blast-radius reduction for the highest-risk public surface on the platform |

None of these conditions are met today.

## Alternatives considered

- **Microservices + micro-frontends now**, to "build it right from the start." Rejected — there is no team size to justify the split, no scaling evidence, and it would discard the option value this codebase already paid for by being layered correctly. Premature decomposition with no forcing function is itself an architecture smell.
- **Stay monolithic forever, never plan for extraction.** Rejected — the named-trigger table exists precisely so this is a deliberate, revisited decision, not a permanent one made by default.

## Consequences

**Positive**
- Zero new operational surface (no new CI pipelines, no new observability stacks, no distributed tracing) for a team too small to carry that tax.
- The codebase's existing investment in pure engines and repository interfaces continues to pay off as cheap *optionality*, not yet-incurred cost.
- New modules (warehouse, procurement, dispatch, visitor management) follow the exact same in-process module pattern already proven by Contract Credit Engine and Asset Health.

**Negative / Costs**
- All modules currently share fate on deploys and incidents. Mitigated by the pod-role scaling pattern already proven for BullMQ workers, and by the named triggers above being monitored, not ignored.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Formalised the monolith-retention decision for the AIOpsXpert rename and manufacturing-ops scope expansion, with explicit future extraction triggers. |
