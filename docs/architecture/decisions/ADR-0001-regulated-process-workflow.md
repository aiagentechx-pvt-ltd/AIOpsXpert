# ADR-0001 — Regulated Process Workflow Architecture

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** All work touching Line Clearance, IPQA, Batch Release, Deviation, Changeover orchestration, and any future regulated process flow (Permit-to-Work, Calibration, Material Issue, CAPA, etc.)
- **Supersedes:** None
- **Related:** [AGENTS.md](../../../AGENTS.md), [libs/workflow](../../../libs/workflow), [libs/event-bus](../../../libs/event-bus), [libs/audit](../../../libs/audit), [libs/domain](../../../libs/domain)

---

## Context

The product is positioned as **pharma operational compliance infrastructure**, not generic workflow SaaS. The initial pharma wedge requires three regulated flows in v1 — Line Clearance (LC), In-Process Quality Assurance (IPQA), and Changeover — and 5–7 process flows within 12 months (Permit-to-Work, Calibration, Material Issue likely next).

The existing [libs/workflow](../../../libs/workflow) `WorkflowEngine` drives Work Order task execution: dependency-ordered tasks, SLA, escalation, completion photos. It is sufficient for operational task execution but is **not** the right vehicle for regulated gated approval flows because:

- Work Orders are operational records, not 21 CFR Part 11 batch records.
- WO tasks are individual unit-of-work completions, not multi-stage gated approvals with witness signatures.
- Folding regulated semantics into WO would couple pharma compliance to general task execution and corrupt both.

This ADR establishes the architecture for regulated process workflows and locks the boundaries that protect the codebase from drifting into either a hardcoded checklist module sprawl or a premature low-code BPM platform.

---

## Decision 1 — Two-Engine Model

Two engines coexist, with non-overlapping responsibilities:

| Engine | Library | Drives | Aggregate root |
|---|---|---|---|
| `WorkflowEngine` | `libs/workflow` (existing) | Work Order task execution: assignment, task lifecycle, dependency order, SLA, escalation, completion proofs | `WorkOrder` + `WoTask` |
| `ProcessWorkflowEngine` | `libs/process-workflow` (new, Sprint 7) | Regulated gated approval flows: stages, gates, witness signatures, evidence requirements, immutable audit | `ProcessWorkflowInstance` |

**Boundary rule:** A Work Order may *reference* a `ProcessWorkflowInstance` via a new `GateTask` type. A WO task of this type cannot complete until the referenced instance reaches a terminal pass state. Neither engine imports the other's runtime code; the link is by ID + event.

**Anti-pattern (forbidden):** branching on workflow type inside either engine, e.g. `if (type === 'LC') { ... }`. Engine behavior is declarative — driven by `ProcessWorkflowDefinition` rows, never type-sniffing.

**Why two engines:** A WO is an operational unit-of-work record; a `ProcessWorkflowInstance` is a regulated batch-context approval ledger. Same primitives (tasks, audit, SLA) appear in both but with different legal/regulatory weight. Merging them couples GxP compliance to every WO change.

---

## Decision 2 — First-Class Regulated Aggregates, Hybrid-Linkable to Work Orders

The following are **first-class domain aggregates** in `libs/domain` with their own lifecycle, repository, and audit trail:

- `Batch` — operational anchor entity (lightweight stub in Sprint 7: id, batchNumber, productCode, productId, status, manufacturingDate, expiryDate, batchSize, plantId)
- `LineClearanceRecord`
- `IpqaInspectionRecord`
- `Deviation` (severity: critical | major | minor; classification: quality | safety | maintenance | process | documentation)
- `BatchReleaseRecord` (stub in Sprint 7, fleshed out post-v1)

Each carries its own audit trail and references `Batch` via FK. Work Orders may link to any of them via `GateTask`, but Work Orders are not their parent.

**Why:** In pharma, LC and IPQA are regulated batch records — not WO children. Inspectors expect them to exist independently with their own audit chain. A WO referencing an LC record is acceptable; a WO *owning* an LC record fails GMP inspection.

**Anti-pattern (forbidden):** storing LC or IPQA state as columns on a Work Order, or as items in `wo_task_history`. They must be persisted in their own tables with their own audit ledgers.

---

## Decision 3 — Versioned, Append-Only Workflow Definitions

`ProcessWorkflowDefinition` is split into two tables:

```text
workflow_definitions          (logical row: id, name, currentVersionId, isArchived)
workflow_definition_versions  (id, definitionId, version, stages JSON, gates JSON,
                               frozenAt, frozenById, isActive)
```

**Rules (non-negotiable):**

1. **Instances bind permanently to a `workflow_definition_version_id`.** Once an instance is started, its definition version is frozen for the life of the instance. No retroactive migration.
2. **Definition version rows are append-only.** No `UPDATE` on `workflow_definition_versions` after `frozenAt` is set. Editing a definition writes a new version row.
3. **Activation is a pointer move.** Marking a new version active updates `workflow_definitions.currentVersionId`. New instances pick up the new active version; existing instances continue on their bound version.
4. **Deprecation requires all instances terminal.** A version row may be archived (`isActive: false`, `isArchived: true`) only after every instance bound to it has reached a terminal state AND the tenant's retention policy is satisfied.
5. **Mutation forbidden mid-flight.** Even in dev/test, never `UPDATE` a definition version. Always cut a new version.

**Why:** Pharma audits require reproducing exactly what an operator saw when they signed a record three years ago. Mutating definitions in place destroys this guarantee.

---

## Decision 4 — Append-Only Audit Invariant

**Every** state transition, signature, evidence upload, approval, rejection, and definition version-bump writes an immutable row in the audit ledger in [libs/audit](../../../libs/audit).

**Aggregate row updates are allowed** (for read efficiency) but the audit ledger row is the legal record. If the two ever disagree, the audit ledger wins.

**Mandatory audit row fields:**

- `id`, `tenantId`, `aggregateType`, `aggregateId`, `eventType`, `payload`, `occurredAt`
- `actorUserId`, `actorRole`, `actorIpAddress`, `actorDeviceId`
- `requestId`, `correlationId`, `traceId`, `causationId` (links to upstream event)
- `prevHash`, `rowHash` — chain-of-custody hash linking each row to the previous one for the same aggregate

**No `UPDATE`. No `DELETE`. No `TRUNCATE`** except via documented retention jobs that must themselves write an audit-of-audit row.

This rule belongs in [AGENTS.md](../../../AGENTS.md) as a non-negotiable, alongside tenant isolation.

**Why:** 21 CFR Part 11 § 11.10(e) requires "use of secure, computer-generated, time-stamped audit trails to independently record the date and time of operator entries and actions that create, modify, or delete electronic records." Row updates do not meet this bar.

---

## Decision 5 — Typed Immutable Domain Events With Causation Metadata

Extend [libs/event-bus](../../../libs/event-bus) with a `DomainEvent<TPayload>` envelope as the mandatory shape for all domain events. **No new `libs/domain-events` lib** — typed contracts live under `libs/event-bus/src/contracts/`.

**Envelope (mandatory fields):**

```ts
interface DomainEvent<TPayload> {
  id: string;
  type: StandardEventType;
  version: number;                 // event schema version
  tenantId: string;
  aggregateType: string;
  aggregateId: string;
  payload: TPayload;
  occurredAt: Date;
  // causation chain — required, not optional
  causationId: string | null;      // immediate parent event id
  correlationId: string;           // ties a business operation together end-to-end
  requestId: string;
  traceId: string;
  // origin
  sourceModule: string;            // 'line-clearance' | 'ipqa' | 'workflow' | ...
  sourceActor: { userId: string; role: string } | { system: string };
}
```

**Rules:**

- Events are immutable after publish. Republishing a corrected event creates a new event with `supersededEventId` in payload.
- `Deviation`, `LineClearanceRecord`, `IpqaInspectionRecord` aggregate state is treated as a **projection** of the event stream. The event stream is canonical; the aggregate row is a cache.
- **No KPI events.** KPIs (Changeover Duration, QA Waiting Time, Machine Idle Time) are derived in the analytics layer from existing operational events. Emitting parallel KPI events creates two sources of truth that drift.

**Ordering guarantee (hard constraint, not implementation detail):**

- Ordering is guaranteed **only within an aggregate** (events sharing the same `aggregateId`) — strictly monotonic by `trustedOccurredAt` (see Decision 10) and audit-row sequence.
- There is **no global event ordering guarantee.** Two events touching different aggregates may be observed out of wall-clock order by consumers. Consumers must not assume Kafka-style total ordering.
- Future Kafka adoption (if any) does not relax this rule — per-partition ordering keyed by `aggregateId` only.

**Why:** Causation + correlation metadata is the foundation for future RCA, AI copilots, APQR trend analysis, and audit replay. It is cheap to add at design time and prohibitively expensive to backfill onto an existing event stream. The ordering rule is locked here because consumers built on the wrong assumption (global ordering) are extremely hard to retrofit.

---

## Decision 6 — Dual-Signature With Tenant-Level Same-User Override

`libs/esignature` (new, Sprint 7) implements 21 CFR Part 11 § 11.200 compliant signatures with the following model:

**Per `StageDefinition` gate config:**

- `requiresSignature: boolean`
- `requiresWitness: boolean` (when true: performer + verifier, two distinct user IDs)
- `requiredSignerRoles?: UserRole[]` (optional role constraints per signer)

**Identity vs approval separation (non-negotiable):**

Signing a gate generates **two separate audit events**:

1. `SignatureChallenged` / `SignatureCompleted` — identity verification (password re-entry + 2FA, with reason text)
2. `GateApproved` / `GateRejected` — workflow approval action

These are separate audit rows linked by `causationId`. Conflating them destroys the audit story.

**Tenant override for small plants:**

A tenant-level `IdentityPolicy.allowSameOperatorDualSign: boolean` (default `false`) permits a single user to satisfy both performer and verifier roles. When the override is active AND a same-user dual-sign occurs:

- Each signature requires its own auth challenge (no session reuse).
- Each signature carries its own `reason: string`.
- The audit row carries `sameUserDualSignOverride: true` and `overrideReason: string`.
- The override usage is itself an audit event (`DualSignOverrideExercised`) for QA review.

The engine refuses the operation if same-user dual-sign is attempted without all four conditions satisfied, even when the policy allows it.

**Why:** Pharma SOPs almost universally require segregation of duties for batch release and LC final approval. Defaulting to single-signer or unconditional same-user dual-sign fails most customer SOP reviews. A documented, audited exception path keeps small Indian formulation plants viable without compromising the audit story.

---

## Decision 7 — Per-Gate Offline Signing Policy

Each `StageDefinition` gate carries two independent flags:

- `allowOfflineEvidence: boolean` — operator may capture photos/QR/checklist ticks without connectivity
- `allowOfflineSign: boolean` — operator may complete a signature without connectivity

**Defaults by pharma risk tier (seed in code):**

| Gate type | `allowOfflineEvidence` | `allowOfflineSign` |
|---|---|---|
| LC routine area check | true | true |
| LC final approval | true | false |
| IPQA in-process check | true | true |
| IPQA final approval | true | false |
| Batch release | false | false |
| Changeover gate | true | true |

**Engine behavior:**

- Offline-attempted operations on `allowOfflineSign: false` gates are hard-rejected client-side with a UX message: "connectivity required — evidence will queue; signature must be completed online."
- Offline signatures (when permitted) are timestamped with both device-local time and server-trusted time on sync; both are recorded in the audit row.
- Offline operations route through the existing offline-sync engine ([feedback_offline_sync_hardening](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/feedback_offline_sync_hardening.md) policy): idempotency keys, attachment-first, conflict UI, visible DLQ.

**Why:** Clean rooms and shielded production areas have unreliable connectivity. Online-only blocks adoption; full-offline cryptographic trust is high complexity. Per-gate granularity matches the actual regulatory risk model.

---

## Decision 8 — Admin Metadata Boundary

Admin UI may modify definition **leaves only**. Definition **structure** is engineer-owned and requires a new definition version (which is a code change).

**Admin-editable (in Sprint 8 admin UI):**

- Checklist item text
- Checklist item order
- SLA threshold minutes per stage
- Approver user assignment per role slot
- Escalation user / supervisor assignment
- Mandatory-evidence flag per checklist item
- Notification recipients

**Engineer-only (code + new definition version):**

- Stages
- Transitions between stages
- Gate semantics (signature required, witness required, evidence required)
- `allowOfflineEvidence` / `allowOfflineSign`
- `requiresWitness`
- Required signer roles
- Event types emitted on stage transitions

**Enforcement:** Admin UI calls a controller endpoint that writes to a `definition_overlay` table per tenant. The engine resolves a definition by composing `workflow_definition_versions` (base) + `definition_overlay` (tenant leaves). The base row is never mutated by admin actions.

**Why:** Without this boundary, "admin form" silently becomes a stealth workflow builder. Each customer would acquire a custom de-facto BPM definition with no validation, no migration story, and no audit-able change history. This is the failure mode that kills regulated SaaS products.

---

## Decision 9 — Data Retention Policy

Regulated records (audit rows, signatures, evidence blobs, workflow definition versions, regulated aggregates) are governed by tenant-configurable retention policies. **Hard-delete before policy expiry is forbidden** for every regulated record type.

**Retention defaults (tenant-configurable in code-seeded tables, surfaced read-only in admin UI):**

| Record type | Default retention | Hard-delete after expiry? | Regulatory basis |
| --- | --- | --- | --- |
| Audit ledger rows | 10 years | Forbidden | 21 CFR Part 11; matches FDA inspector look-back window |
| E-signature events | 10 years | Forbidden | Same |
| Evidence blobs (photos / video / voice / docs) | 7 years | Tenant policy | Schedule M; WHO TRS 957 |
| Workflow definition versions | 10 years from last terminal instance | Forbidden | Must reproduce what operators saw |
| LineClearance / IPQA / Deviation aggregates | 10 years | Forbidden while linked instances retained | Same |
| Batch aggregate | 5 years after expiry date | Tenant policy | Schedule M § 17(d) |
| Operator notes / narrative | Tied to parent record | Forbidden | Part of regulated record |

**Rules:**

1. Retention windows are read-only in admin UI. Changes require an engineer-authored migration and an audit-of-config row.
2. Cleanup jobs that purge expired records must themselves write a `RecordPurged` audit row capturing policy, window, and the approving QA user — audit-of-audit.
3. Hard-delete bypassing retention is permitted only with QA-officer dual-sign + documented legal-hold release. Never automated.
4. Soft-delete (`isArchived: true`) is permitted at any time but does **not** satisfy retention deletion.

**Why:** Indian Schedule M, US 21 CFR Part 11, and EU GMP Annex 11 all mandate multi-year electronic record retention. Future cleanup automation will silently violate compliance unless retention is encoded at the data layer, not as an afterthought.

---

## Decision 10 — Clock Trust Model

**Server time is authoritative for all regulated records and events.**

Every audit row and `DomainEvent<T>` envelope carries three timestamp fields:

- `deviceOccurredAt: Date` — operator's device clock at the moment of action (informational only; may be inaccurate)
- `serverOccurredAt: Date` — server clock at the moment the action was committed to the audit ledger
- `trustedOccurredAt: Date` — equals `serverOccurredAt` by definition; the legal record time

**Rules:**

1. Ordering, retention windows, audit replay, and analytics use `trustedOccurredAt` exclusively. `deviceOccurredAt` is retained for forensic / drift detection only.
2. Offline-captured records carry both timestamps; `serverOccurredAt` is set at sync time. The delta is persisted as `clockSkewMs` and surfaced in operator UIs.
3. Excessive skew on a signed record (default > 5 minutes, tenant-configurable) triggers a `ClockSkewWarning` audit event for QA review and an in-app warning on the operator's next session.
4. The server clock is itself an audited dependency. The host's NTP source and last sync time must be retrievable for any audit window — captured by a recurring `ServerClockProbe` audit row.

**Why:** Mixing device and server timestamps without an explicit trusted designation is a recurring root cause of failed pharma audits. Device clocks drift; on many devices users can set them; they cannot serve as the legal record.

---

## Decision 11 — Evidence Integrity Model

`libs/evidence` defines a uniform evidence-record contract used by LC, IPQA, EHS, Changeover, and future Deviation investigation flows.

**Mandatory fields on every evidence record:**

- `id`, `tenantId`, `parentRecordType`, `parentRecordId`
- `kind: 'photo' | 'video' | 'voice' | 'document' | 'qr_scan' | 'reading'`
- `blobUri: string` — storage backend reference
- `blobSha256: string` — content hash computed client-side at capture, verified server-side on upload, stored immutably
- `mimeType: string`
- `byteSize: number`
- `capturedAt: Date` — device-clock timestamp at capture
- `uploadedAt: Date` — server-clock timestamp at receipt
- `capturedByUserId: string`
- `captureDeviceId: string`
- `captureGeo?: { latitude: number; longitude: number; accuracyMeters: number }`
- `exifStripped: boolean`

**Rules:**

1. **Hash immutability.** `blobSha256` is re-verified on every retrieval. Mismatch surfaces an `EvidenceTamperDetected` audit event and quarantines the record pending QA review.
2. **EXIF stripping default-on.** Photos and videos default to EXIF stripped on upload to protect operator privacy and prevent accidental PII leakage. A per-tenant policy `retainOriginalExif: boolean` (default `false`) overrides for tenants that require GPS / camera-serial retention. When `true`, the original-EXIF blob is stored **encrypted at rest** and accessible only via audited request.
3. **No in-place edit.** Evidence blobs are immutable post-upload. Operator markup, QA highlights, and annotations are stored as **separate evidence rows** referencing the parent — never as mutations of the original.
4. **Quarantine is not delete.** Hash-mismatched blobs remain stored; the audit story is preserved. Removal requires QA-officer sign-off and writes its own audit row.

**Why:** Photos and videos are routinely the deciding evidence in pharma deviations and incident investigations. Without content-hash + immutability guarantees, evidence is legally weak. EXIF stripping by default prevents accidental PII disclosure when records leave the tenant boundary (e.g., shared with auditors or insurers).

---

## Design Principles (non-decision commitments)

These are project-wide commitments that future code must respect. They are not numbered decisions because they don't carry binary alternatives — they're discipline rules.

### Principle A — Human narrative is first-class

Every regulated aggregate (LC, IPQA, Deviation, Batch, Changeover) carries explicit free-text fields:

- `operatorNotes: string` — narrative from the shop-floor operator
- `qaRemarks: string` — narrative from QA personnel
- `investigationNarrative: string` (deviations only) — root cause discussion

These fields are **not** to be normalized away "for cleanliness" by future schema refactors. LLM-driven operational intelligence in later phases derives enormous value from operator narrative — sanitizing the data destroys that asset.

### Principle B — Operational context anchoring via `topologyNodeId + assetId`

LC, IPQA, Changeover, Deviation, and Batch aggregates each carry exactly two operational-context fields:

- `topologyNodeId?: string` — FK to the **most specific** [`TopologyNode`](../../../libs/domain/src/topology.ts) that locates this record (typically a `Zone`, or `LineWardUnit` / `Building` when finer not available)
- `assetId?: string` — FK to the equipment ([`Asset`](../../../libs/database/src/entities/asset.entity.ts)) when the record is tied to a specific machine

**Do not add `equipmentId`, `roomId`, `lineId`, or `areaId` columns.** The ancestor chain (Enterprise → Site → PlantHospital → Building → LineWardUnit → Zone) is derivable in one query from `topology_node.materialized_path`. Parallel FKs to each hierarchy level create redundancy, synchronization drift, and FK sprawl. See [ADR-0017](ADR-0017-canonical-operational-topology.md) for the full topology model and link rules.

This anchoring is the seed of the operational knowledge graph: contamination tracing, hotspot detection, APQR, predictive risk, and AI clustering all depend on the topology-link joins existing from day one. Required from Sprint 7 schema design — adding them after data exists is painful.

### Principle C — No KPI events

KPIs are projections of the operational event stream, computed in the analytics layer. The system never emits a `ChangeoverDurationRecorded` event in parallel with the underlying `ChangeoverStarted` / `ChangeoverCompleted` operational events. Two sources of truth drift; one source is replayable forever.

### Principle D — Tenant isolation extends to this architecture's new surface area

[AGENTS.md](../../../AGENTS.md) already mandates tenant isolation as a non-negotiable across the codebase. This architecture extends the invariant explicitly to all new aggregates, events, audit rows, and evidence introduced here:

- Every `ProcessWorkflowDefinition`, `ProcessWorkflowDefinitionVersion`, `ProcessWorkflowInstance`, `LineClearanceRecord`, `IpqaInspectionRecord`, `Deviation`, `Batch`, `BatchReleaseRecord`, and `EvidenceRecord` row carries `tenantId` and is filtered by it on every query.
- Every `DomainEvent<T>` envelope carries `tenantId` and is published on tenant-scoped topics. Cross-tenant event subscriptions are forbidden in application code.
- Every audit ledger row carries `tenantId`.
- Every evidence blob is stored under a tenant-scoped storage prefix; the storage adapter rejects cross-tenant blob reads at the boundary.
- Cross-tenant joins are forbidden in application services. Cross-tenant queries are forbidden in repositories. Admin / ops cross-tenant tooling must itself write audit rows.

This is not an opt-in; it is a structural invariant of every table, event, blob, and topic in this architecture.

### Principle E — Aggregates are projections; events are canonical (partial event sourcing)

The system practices **partial event sourcing**: the event ledger is the canonical record of what happened; aggregate row state (`Deviation.status`, `LineClearanceRecord.currentStage`, `IpqaInspectionRecord.lastSignedGateId`) is a **cached projection** rebuildable from the event stream.

**Implications:**

- For any aggregate, replaying its event stream from `aggregateCreated` through `latestEvent` must reproduce the current aggregate row state. Projection logic is pure and deterministic given the same event sequence and bound definition version.
- Aggregate row mutation paths must always emit a corresponding event in the same transaction. An aggregate row that changed without an event is a defect, not a feature.
- Audit replay for any aggregate over any time window is a supported operation. Sprint 7 ships a `replayAggregate(tenantId, aggregateId, asOf?: Date)` utility in `libs/process-workflow`.
- Replay determinism is guaranteed **within an aggregate**, not globally (see Decision 5 ordering rule).

**This is not full CQRS / full event sourcing.** See "Explicit non-goals" below.

---

## Explicit non-goals

The following are deliberately **not** part of this architecture and must not be introduced under "improvement" or "modernization" PRs without a new ADR explicitly superseding this one:

- **Full CQRS** — separate command-side and read-side models with different storage. Operational complexity not justified by current scale or query patterns.
- **Full event sourcing** — aggregate state stored exclusively as event stream with no materialized columns. Increases debugging difficulty, migration burden, and rebuild latency; partial event sourcing (Principle E) captures the regulated-replay value without the cost.
- **Kafka-first architecture** — making Kafka the system of record. The event bus may adopt Kafka as a transport, but the audit ledger (PostgreSQL) remains the legal record. Kafka data loss must never lose audit data.
- **Drag-and-drop workflow / BPMN designer UI** — see Decision 8 admin metadata boundary. Customers reorder leaves; engineers define structure.
- **Generic process-DSL or rules engine** — declarative `ProcessWorkflowDefinition` rows are sufficient. Adding a Turing-complete rules layer ("when X and Y then Z, otherwise loop until Q") creates an unauditable shadow workflow.
- **Per-tenant code branches** — every tenant runs the same code. Tenant variance lives in `definition_overlay` (leaves only), policies, and IAM roles. Forking code per tenant is forbidden.
- **KPI events** — see Principle C. KPIs are derived projections, not emitted operational events.
- **Workflow-engine-side branching by workflow type** — see Decision 1. The engine never sees a workflow's identity; it operates on declarative `StageDefinition` and `GateDefinition` rows.

Each of these is a path that initially looks like the next natural step but compounds into a different product (BPM platform, low-code SaaS, distributed event-sourced engine) that we are explicitly **not** building.

---

## Consequences

### Positive

- Pharma audit-ready architecture from day one (no rework before SOC 2 / 21 CFR Part 11 attestation).
- New process flows (PTW, Calibration, Material Issue, CAPA) drop in as definitions + light modules at near-zero engine cost.
- Operational event stream becomes the seed of future AI / APQR / RCA capabilities.
- Clean boundary prevents WO module and process module from corrupting each other.
- Admin metadata boundary keeps configuration scalable without becoming a stealth platform play.

### Negative / Costs

- Sprint 7 cost is higher than a "hardcoded LC module" approach (~1.5× effort) because of engine + evidence + esig + versioning + Batch stub all landing together.
- Two engines coexisting requires documentation discipline — risk of future engineers confusing them. Mitigated by this ADR + AGENTS.md cross-reference.
- Append-only audit + versioned definitions increase storage cost. Acceptable for pharma-regulated tenant economics.
- Admin metadata overlay adds a second resolution step at runtime (base + overlay). Cached after first resolve.

### Followup actions

- [ ] Update [AGENTS.md](../../../AGENTS.md) with: (a) append-only audit invariant, (b) two-engine boundary rule, (c) definition version mutability ban.
- [ ] Write `SPRINT_7_PLAN.md` covering `libs/process-workflow`, `libs/evidence`, `libs/esignature`, `Batch` stub aggregate, `DomainEvent<T>` envelope migration, and the engine + audit + e-sig test suites.
- [ ] Add an `ADR-INDEX.md` once a second ADR exists.

---

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Initial accepted version covering 8 decisions + 3 principles. |
| 2026-05-26 | Founder + PM | Added Decisions 9 (data retention), 10 (clock trust), 11 (evidence integrity); event-ordering rule into Decision 5; Principles D (tenant isolation extension) and E (aggregates as projections / partial event sourcing); Explicit Non-Goals section. |
