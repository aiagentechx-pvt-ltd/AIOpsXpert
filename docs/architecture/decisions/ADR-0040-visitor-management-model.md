# ADR-0040 — Visitor Management Model

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Visitor pre-registration, check-in/check-out, host notification
- **Related:** [ADR-0017](ADR-0017-canonical-operational-topology.md), [ADR-0037](ADR-0037-single-deployable-role-differentiated-scaling.md), [ADR-0042](ADR-0042-physical-identifier-and-capture-method-strategy.md), [ADR-0045](ADR-0045-product-principles-and-ai-readiness.md)

---

## Context

Visitor Management is new scope (RM sourcing → warehouse → dispatch → visitor management, in that priority order per founder direction). It is the lowest-priority new module but is designed now so its data model doesn't need inventing from scratch later.

## Decision

**Simple CRUD plus a state machine, not a regulated-process-workflow instance.** `Visitor` (new, `libs/domain/src/visitor.ts`): `name`, `contact`, `hostUserId`/`hostName`, `purpose`, `topologyNodeId?` (the Site/Building being visited, per the ADR-0017 anchor rule — no parallel `siteId` column), `checkInAt?`, `checkOutAt?`, `status` (`'pre_registered'|'checked_in'|'checked_out'`). A small `libs/visitor-management` engine validates the state-machine guards (cannot check out before checking in, etc.).

**Not a regulated-process-workflow instance by default.** The append-only audit ledger and e-signature machinery built for GxP processes (Line Clearance, Batch Release) is not required for ordinary visitor check-in. A tenant that needs visitor logs as part of a healthcare access-control compliance record integrates optionally with `libs/healthcare-compliance` — this is an add-on, not the default shape, keeping the base model simple per the anti-over-engineering principle in ADR-0045.

**Badge identifiers (QR/RFID) are a future consumer of ADR-0042's identifier strategy**, not built now — noted so the field doesn't need to be invented from scratch when it's actually needed.

**The public kiosk/self-checkin security boundary is explicitly deferred.** This ADR specifies the data model only. A kiosk-facing endpoint is the highest-risk public surface on the platform (anonymous/low-trust network access); per ADR-0037's trigger table, if that surface needs an isolated security/network posture different from the rest of AIOpsXpert, the correct extraction is a small standalone app for just the check-in screen, not a micro-frontend framework bolted onto the main SPA.

**Per ADR-0045's sourced product principles:** keep the configuration surface minimal and notification defaults conservative — real visitor-management software reviews cite exactly these as the most common usability complaints (confusing configuration screens, notification spam).

## Alternatives considered

- **Model Visitor as a regulated-process-workflow instance from day one**, for consistency with other compliance-sensitive modules. Rejected — forces every tenant through audit-ledger/e-signature machinery they don't need; the healthcare-compliance integration path covers the minority that do.

## Consequences

**Positive**
- Fast to build and test; no dependency on the regulated-workflow engine.
- Anchors cleanly to existing `TopologyNode` infrastructure with zero new FK columns.

**Negative / Costs**
- If a tenant later needs append-only visitor-log auditing for compliance, that's an explicit opt-in integration to design then, not a retrofit of the base model (the base model's simplicity is the point).

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Specified the Visitor Management data model; deferred the kiosk security boundary and badge identifiers. |
