# ADR-0049 — Quality & Inspection Service

- **Status:** Accepted
- **Date:** 2026-06-22
- **Scope:** Incoming/in-process/final inspection, sampling, disposition, and GxP-grade deviation management
- **Related:** [ADR-0001](ADR-0001-regulated-process-workflow.md), [ADR-0047](ADR-0047-stock-availability-quality-status.md), [ADR-0041](ADR-0041-fg-dispatch-outbound-logistics-model.md)

---

## Context

Incoming/in-process/final inspection is non-negotiable for the pharma and apparel verticals and was previously parked as deferred. Without it, pharma RM cannot legally move out of quarantine (ADR-0047) and FG cannot be released to dispatch with a documented quality gate. The question is whether this needs a new state-machine engine or can reuse what already exists.

## Decision

**An inspection is a regulated process-workflow, not a new engine.** Exploration confirmed `libs/process-workflow`'s engine (`src/engine.ts`) is generic — a stage/gate/checklist/evidence/signature state machine driven entirely by declarative `StageDefinition`/`GateDefinition` rows, never branching on workflow type. `'ipqa'` is already a declared `category` value with no aggregate yet. So quality ships as `ProcessWorkflowDefinition` with `category: 'quality_inspection'`, zero engine changes — reusing `libs/evidence` (hashed photos), `libs/esignature` (QA sign-off, witness), `libs/audit` (append-only regulated ledger), and `libs/calibration`'s `evaluateTolerance(measured, expected, tolerance)` for numeric pass/fail. The new module lives entirely inside the existing monolith (`libs/quality` + `apps/api/src/modules/quality/`) — not a separate deployable — consistent with ADR-0037; its extraction triggers stay the same as ADR-0037's.

**New entities** (`libs/domain/src/quality.interfaces.ts`, `libs/database/src/entities/`):

1. **`InspectionRecord`** — one discriminated aggregate, not five, mirroring `LineClearanceRecord` (wraps a `ProcessWorkflowInstance`): `inspectionType: 'incoming'|'in_process'|'final'|'supplier'|'periodic'`. Anchors `topologyNodeId?/assetId?/batchId?` (ADR-0017) plus contextual refs `materialId?/stockLotId?/purchaseOrderId?/dispatchOrderId?`. Carries `disposition: 'pending'|'accepted'|'rejected'|'rework'|'concession'`, `resultSummary`.
2. **`InspectionSpecification`** — the machine-evaluable "what to test" master per material/category: parameters (name, `expectedValue`, `lowerLimit`, `upperLimit`, `unitOfMeasure`, sampling-plan ref). Upgrades the current string-only `ChecklistItemDefinition.acceptanceCriteria` to a structured spec `evaluateTolerance` can score automatically.
3. **`DeviationRecord`** — a proper pharma-grade aggregate: `severity`, `classification` (`'quality'|'safety'|'process'|'documentation'`), root-cause narrative, links to the triggering `InspectionRecord`, approval via the process-workflow engine, audit-ledger-backed. The existing `ProcedureDeviationEntity` is a lightweight SOP-step-deviation stub and stays for that narrow use — it is not GxP-hardened and is a distinct aggregate, not edited.
4. **`Capa`** (P1, fast-follow, not in the first cut) — corrective/preventive action, itself a `ProcessWorkflowDefinition` (`category: 'capa'`).

**Sampling.** Ship a simple AQL lookup (ANSI/ASQ Z1.4 General Inspection Level II default) as a pure function `resolveSamplingPlan(lotSize, level) → { sampleSize, acceptNumber, rejectNumber }` — not a configurable sampling-plan designer (avoids the SAP over-config trap, per ADR-0045).

**Pure engines** (`libs/quality`): `evaluateInspection(spec, results) → disposition` (composes `evaluateTolerance`), `resolveSamplingPlan(...)`. Both deterministic, version-stamped, unit-tested like `contract-credit.engine.spec.ts`.

**Integration with the warehouse — quality is the gate, not a parallel mechanism:**
- **Incoming (IQC):** RM receipt lands `quarantine` (ADR-0047). An `InspectionRecord(incoming)` is auto-created per `MaterialCategory` policy; pass releases the lot to `unrestricted`; fail sets `rejected` and auto-raises a `DeviationRecord` (with optional return-to-vendor via ADR-0039).
- **In-process (IPQA):** inspection against a `Batch`/`ProductionRun` mid-run.
- **Final (FQC):** gates `DispatchOrder` (ADR-0041) — FG cannot dispatch until final inspection passes.

## Alternatives considered

- **A new bespoke inspection state machine.** Rejected — `libs/process-workflow`'s engine is already generic enough; building a second engine would duplicate stage/gate/evidence/signature logic this codebase already has.
- **A configurable sampling-plan designer.** Rejected — the exact over-configuration trap SAP reviewers cite (ADR-0045); a fixed AQL lookup covers the real need at a fraction of the build/maintenance cost.
- **Fold `DeviationRecord` into the existing `ProcedureDeviationEntity`.** Rejected — the existing entity is a narrow SOP-step stub; conflating it with a GxP-grade deviation aggregate would weaken both.

## Consequences

**Positive**
- Pharma RM and FG both get a real, audit-ledger-backed quality gate with no new engine to build or maintain.
- `InspectionSpecification` makes pass/fail machine-evaluable instead of relying on free-text acceptance criteria.

**Negative / Costs**
- CAPA, SPC control charts, stability studies, market-complaint management, and a configurable sampling-plan designer remain out of scope (see ADR backlog/feature graveyard).

## Enforcement

- Any new inspection-like workflow must be modeled as a `ProcessWorkflowDefinition` category, not a bespoke state machine — review rejects parallel workflow engines.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-06-22 | Founder + Claude (planning session) | Promoted Quality & Inspection from deferred to in-scope, reusing the existing process-workflow engine. |
