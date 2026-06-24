# Sprint 7 Plan — LC Vertical-Slice Tracer Bullet

- **Status:** Planning → starting 2026-05-27
- **Length:** 2 weeks (Week 0 prep + Week 1 + Week 2)
- **Theme:** Ship **one fully working Line Clearance happy path end-to-end** — from operator UI through offline queue → audit ledger → event publish → topology anchoring → version binding. Architecture falsification, not architecture completion.
- **Anchor ADRs:** [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md), [ADR-0017](docs/architecture/decisions/ADR-0017-canonical-operational-topology.md)
- **Supersedes:** the earlier foundation-first plan (Sprint 7 v1, 2026-05-26)

---

## Sprint goal

By end of Sprint 7, an operator can complete **one real Line Clearance record** end-to-end on a tablet — sign it (single signer with 2FA), upload one photo of evidence, sync from offline, and have the result land in an append-only audit ledger that validates from a clean replay. Architecture invariants from ADRs 0001 / 0006 / 0007 / 0010 / 0017 are exercised by this one slice; nothing is stubbed below the invariant line.

**Framing — this is a tracer bullet.** The aim is to *prove the architecture works under realistic conditions*, not to deliver complete library coverage. Edge cases, witness signatures, EXIF stripping, the admin overlay UI, the replay fuzz matrix, and the Changeover orchestrator all push to Sprint 8+.

## Non-goals (explicit)

| Out of scope in Sprint 7 | Where it lands |
| --- | --- |
| Witness / dual-signature flow | Sprint 8 |
| EXIF stripping (only basic JPEG metadata removal in Wave 2) | Sprint 8 |
| Admin metadata-overlay UI | Sprint 8 |
| Definition promotion / activation UI | Sprint 8 |
| 100-sequence replay-determinism fuzz matrix | Sprint 8 |
| Changeover orchestrator module (graduating QCO) | Sprint 10 |
| IPQA module | Sprint 9 |
| `Deviation` aggregate + classification | Sprint 9 |
| BMR / BPR / batch genealogy | Sprint 11+ |
| KMS / Vault migration (pilot `KMS_KEK_BASE64` bootstrap stays) | Sprint 9–10 |
| Web-only — no native mobile in Sprint 7 (LC happens on tablet web for now) | Sprint 8+ |

---

## Hard invariants — **no shortcuts** in the slice

Even though the slice is thin, these invariants are non-negotiable. Bypassing any one of them turns the tracer bullet into a fake demo and the slice loses its architectural-validation value.

| Invariant | Where defined | Slice must exercise it |
| --- | --- | --- |
| `topologyNodeId + assetId` anchoring on every regulated record | [ADR-0017](docs/architecture/decisions/ADR-0017-canonical-operational-topology.md) Decision 3 | LC record FKs to a real `TopologyNode` (seeded Zone) + Asset |
| Append-only audit ledger with `prevHash` / `rowHash` chain | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 4 | Every stage transition + signature + evidence upload writes a chain row |
| `DomainEvent<T>` envelope with `causationId`, `correlationId`, `trustedOccurredAt`, `sourceModule`, `sourceActor` | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 5, [ADR-0007](docs/architecture/decisions/ADR-0007-observability-contract.md) | LC events use the typed envelope, never raw payloads |
| Workflow definition-version binding on every instance | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 3 | LC instance FKs to `workflow_definition_version_id`, never the logical definition id |
| Evidence content-hash + immutability | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 11 | Photo upload computes `blobSha256` client-side, server verifies on upload, re-verifies on retrieval |
| Identity-verification event separate from approval event | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 6 | `SignatureChallenged` / `SignatureCompleted` audit rows precede `GateApproved` (separate `causationId` links) |
| Tenant isolation on every query, event, blob, audit row | [ADR-0006](docs/architecture/decisions/ADR-0006-tenant-isolation.md), [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Principle D | Repo methods take `tenantId`; blob path begins `tenants/<tenantId>/evidence/...` |
| Offline queue with idempotency key + conflict UI + attachment-first | [ADR-0010](docs/architecture/decisions/ADR-0010-offline-first-mobile-sync.md) | LC checklist + signature can be captured offline, sync drains with `X-Idempotency-Key`, 409 raises conflict UI |
| Server time authoritative (`trustedOccurredAt = serverOccurredAt`) | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 10 | Both `deviceOccurredAt` + `serverOccurredAt` captured on offline records |
| Replay determinism for the happy path | [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Principle E | One LC instance's event sequence replays into identical aggregate state |

If a wave runs out of time, **drop a feature, never an invariant.**

## Safe to stub (sprint 8+ extensions)

These are explicitly stubbed or simplified so the slice ships in two weeks. Each must be revisited in Sprint 8.

- **Witness signature** — `requiresWitness: false` on every Wave 2 gate. Engine has the field; just doesn't exercise it.
- **EXIF stripping** — Wave 2 strips basic JPEG headers only; advanced format edge cases (HEIC, RAW, video EXIF) deferred.
- **Admin metadata overlay** — definition leaves are read-only in Sprint 7. No `definition_overlay` table writes from a UI; engineers edit the seeded JSON.
- **Definition promotion / activation UI** — seeded `LC-Tablet-Compression-v1` is the only active version; no version-bump flow.
- **Replay fuzz matrix** — happy-path replay only in Sprint 7. Random-sequence fuzz testing of 100 event orderings ships in Sprint 8.
- **Changeover orchestrator** — QCO stays as the existing WO type in Sprint 7. Graduating it to a process workflow happens in Sprint 10.
- **`Deviation` aggregate** — gate-reject path in Sprint 7 writes a `GateRejected` audit row but does NOT create a Deviation. Sprint 9 wires that path.
- **Per-tenant `IdentityPolicy.allowSameOperatorDualSign` admin UI** — column exists, default `false`, no UI.

---

## Week 0 — Prep (1–2 days)

### Charter 1 — Master Operational Data Model

File: `docs/architecture/charters/master-operational-data-model.md` (drafts the content that promotes to full [ADR-0017](docs/architecture/decisions/ADR-0017-canonical-operational-topology.md) before Sprint 7 code lands).

The operational topology hierarchy **already exists** in [libs/domain/src/topology.ts](libs/domain/src/topology.ts) + [libs/database/src/entities/topology-node.entity.ts](libs/database/src/entities/topology-node.entity.ts) + [libs/database/src/repositories/typeorm-topology-node.repository.ts](libs/database/src/repositories/typeorm-topology-node.repository.ts) — `TopologyNode` with materialized path, 6 levels (Enterprise → Site → PlantHospital → Building → LineWardUnit → Zone), tenant-scoped, pure engine + repo. The charter **formalises** this as canonical; it does **not** create new hierarchy tables.

Decisions to lock in the charter:

1. `TopologyNode` is the canonical operational hierarchy. No new `areas`, `lines`, `rooms` tables.
2. Regulated aggregates anchor via `topologyNodeId? + assetId?` (per [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Principle B).
3. `Batch` is new in Sprint 7 (pharma GxP stub); distinct from existing `ProductionRun` (OEE).
4. `Batch ↔ Asset` is many-to-many.

### Charter 2 — Time Semantics

File: `docs/architecture/charters/time-semantics.md`. Locks:

1. All timestamps `TIMESTAMPTZ` UTC.
2. `trustedOccurredAt = serverOccurredAt` is the legal record time.
3. Per-aggregate ordering by `(trustedOccurredAt, audit_sequence)`. No global ordering.
4. Tenant timezone for **rendering only**, never storage / ordering.
5. ISO 8601 with offset in all API contracts.

### Cleanup — Delete dead legacy-hierarchy code

Delete the 5 dead-code files + 4 wiring lines per [ADR-0017](docs/architecture/decisions/ADR-0017-canonical-operational-topology.md) Decision 8:

- [libs/database/src/entities/hierarchy.entity.ts](libs/database/src/entities/hierarchy.entity.ts)
- [libs/database/src/repositories/typeorm-hierarchy.repository.ts](libs/database/src/repositories/typeorm-hierarchy.repository.ts)
- [libs/domain/src/hierarchy.repository.ts](libs/domain/src/hierarchy.repository.ts)
- [apps/api/src/modules/masters/hierarchy.service.ts](apps/api/src/modules/masters/hierarchy.service.ts)
- `apps/api/src/modules/masters/hierarchy.controller.ts`
- Lines 239, 240, 386, 459 in [apps/api/src/app.module.ts](apps/api/src/app.module.ts)

1 hour. No data migration; nothing to migrate.

---

## Wave 1 — Minimum viable regulated infrastructure (Week 1)

Goal: the engine + persistence + audit + event bus extensions needed for the LC happy path to execute. **Nothing more.** Every other lib method that LC's happy path doesn't call ships as a typed signature with a `TODO: Sprint 8` body.

### `libs/process-workflow` — happy path only

Engine methods exercised in Wave 1:

- `startInstance(input): { instance, history, events }`
- `advanceStage(instance, fromStageId, toStageId, ctx): { instance, history, events }`
- `signGate(stageInstance, gateId, signature, ctx): { stageInstance, history, events }` — **single signer only, `requiresWitness: false`**
- `recordEvidence(instance, stageId, evidenceMeta, ctx): { instance, history }`
- `replayAggregate(events, definitionVersion): instance` — **happy-path replay only**

Stubbed (TODO Sprint 8):
- Witness-signature validation branches
- `validateSameOperatorDualSign` policy check
- Drift / definition-mismatch error paths beyond the simple case

### `libs/evidence` — hash + verify only

- `EvidenceRecord` interface (per [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 11)
- `computeBlobSha256(buffer): string`
- `verifyBlobIntegrity(record, fetchedBuffer): boolean`
- `stripExifBasic(jpeg: Buffer): Buffer` — JPEG APP1 marker removal only; HEIC / RAW / video deferred

### `libs/esignature` — single-signer + 2FA

- `SignatureChallenge` / `SignatureCompletion` event types (separate audit events)
- `GateApproval` event type
- `composeAuditChain(challenge, completion, approval): { chainHash }`
- Single-signer policy. `requiresWitness: false` is the only branch wired in Wave 1.

### `libs/event-bus` — `DomainEvent<T>` envelope live

Extend [libs/event-bus/src/index.ts](libs/event-bus/src/index.ts) with the typed envelope from [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 5. All new LC event types use it; legacy event types are migration-flagged but not refactored.

New typed events for LC slice:
`ProcessWorkflowInstanceStarted`, `StageAdvanced`, `GateApproved`, `GateRejected`, `SignatureChallenged`, `SignatureCompleted`, `EvidenceRecorded`, `BatchCreated`.

### `libs/audit` — chain-of-custody hash live

- Audit row gains `prevHash`, `rowHash`, `sequence` columns for the new aggregate types (legacy rows unchanged).
- `computeRowHash(prevHash, row): string` pure helper.
- Append-only enforcement via app-level guard + DB trigger.

### Migrations

5 migrations only (no Areas/Lines, no separate audit-of-audit for now):

1. `1781000000000-AddProcessWorkflowDefinitionTables.ts` — `workflow_definitions`, `workflow_definition_versions`, `definition_overlay` (table exists, no UI writes)
2. `1781000010000-AddProcessWorkflowInstanceTables.ts` — `process_workflow_instances`, `stage_instances`, `gate_approval_events`
3. `1781000020000-AddRegulatedAuditLedger.ts` — `process_workflow_audit` (append-only, chain-of-custody)
4. `1781000030000-AddEvidenceRecordsTable.ts` — `evidence_records`
5. `1781000040000-AddBatchAggregateStub.ts` — `batches`, `batch_asset_link`

### Tests in Wave 1

Just enough to prove the invariants:

- One happy-path engine spec: start → advance → sign → complete → replay → identical state
- One audit chain integrity spec: tamper detection across a 5-row chain
- One evidence hash spec: compute, verify, mismatch quarantine
- One tenant-isolation spec: cross-tenant query returns nothing

The 100-sequence replay fuzz matrix is deferred to Sprint 8.

---

## Wave 2 — LC vertical slice (Week 2)

Goal: an operator opens the LC page, walks a real workflow, signs, uploads a photo, and the data lands correctly.

### Domain: `LineClearanceRecord` aggregate

In [libs/domain](libs/domain):

```ts
interface LineClearanceRecord extends TenantScoped {
  id: string;
  processWorkflowInstanceId: string;
  batchId?: string;
  topologyNodeId?: string;   // most-specific Zone
  assetId?: string;
  status: 'in_progress' | 'completed' | 'rejected';
  startedAt: Date;
  completedAt?: Date;
  operatorUserId: string;
  operatorNotes?: string;
  qaRemarks?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

Repository interface + token; TypeORM entity + mapper; injection wiring.

### Service + endpoints in `apps/api/src/modules/line-clearance/`

- `LineClearanceService.startRecord(tenantId, input): LineClearanceRecord`
- `LineClearanceService.advanceStage(tenantId, recordId, stageId, ctx)`
- `LineClearanceService.signGate(tenantId, recordId, gateId, signature)`
- `LineClearanceService.recordEvidence(tenantId, recordId, stageId, evidence)`
- `LineClearanceService.getRecord(tenantId, recordId)`

Endpoints (minimal set):

- `POST   /api/v1/lc/records` — start
- `GET    /api/v1/lc/records/:id` — read
- `POST   /api/v1/lc/records/:id/stages/:stageId/advance`
- `POST   /api/v1/lc/records/:id/stages/:stageId/evidence` — multipart, idempotent
- `POST   /api/v1/lc/records/:id/stages/:stageId/sign` — 2FA flow

All accept `X-Idempotency-Key` (per [ADR-0010](docs/architecture/decisions/ADR-0010-offline-first-mobile-sync.md)). All emit typed `DomainEvent<T>` envelopes.

### Web UI in `apps/web/src/app/line-clearance/`

One operator-facing page per stage:

1. **Start screen** — pick the topology Zone, pick the asset (tablet press), pick the seeded definition (`LC-Tablet-Compression-v1`). Creates the record.
2. **Stage walkthrough** — checklist items rendered from the definition, evidence upload buttons, advance button.
3. **Sign screen** — re-enter password + OTP, enter reason text, submit. Two audit events fire (challenge + approval).
4. **Done screen** — green check, "LC record completed" timestamp + record ID.

Uses [libs/api-client](libs/api-client). React + existing app shell.

### Offline-sync wiring for LC

Extend the existing offline-sync engine ([feedback_offline_sync_hardening](C:\Users\USER\.claude\projects\d--Personal-my-start-up-aiopsxpert\memory\feedback_offline_sync_hardening.md)):

- Idempotency key generated client-side per mutation.
- Evidence: attachment-first via presigned URL.
- Conflict UI on 409 (rare in Wave 2 since this is single-operator; still wired).
- Visible DLQ badge.

The LC routine checks (low-risk gates per [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 7 defaults) have `allowOfflineSign: true`. LC final approval has `allowOfflineSign: false` — operator must reconnect to sign.

### Seeded definition

In `libs/process-workflow/src/seed/lc-tablet-compression-v1.ts`:

- 4 stages: Area Cleanliness → Material Removal → Documentation → Final Approval
- ~12 checklist items per stage (real pharma LC content; refined in Workflow Reality Review)
- Single signer (no witness) — Wave 1 limitation
- `allowOfflineSign: true` on first 3 stages, `false` on Final Approval

Seeded via `apps/api/scripts/seed-process-definitions.ts`.

### Telemetry from day one

Every LC mutation logs structured fields (already required by [ADR-0007](docs/architecture/decisions/ADR-0007-observability-contract.md)) PLUS the following Sprint-7-specific timing fields:

- `lc.stage_advance_ms` — time between two stages
- `lc.evidence_upload_attempts` — number of retries before success
- `lc.signature_total_ms` — time from challenge start to approval commit
- `lc.offline_queue_lag_ms` — time between queuing offline and server commit
- `lc.audit_writes_per_action` — how many audit rows a single user action produces (write amplification)

These go into Pino structured logs; a Grafana dashboard can derive panels post-Sprint 7. No new event types are emitted for these — they are derived projections per [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 5 / Principle C.

---

## Acceptance criteria

Sprint 7 is done when **all** of the following hold:

- [ ] Both Week 0 charters land in `docs/architecture/charters/`.
- [ ] Dead-code cleanup complete (5 files + 4 wiring lines gone).
- [ ] Wave 1 libs ship: `libs/process-workflow`, `libs/evidence`, `libs/esignature` + extensions to `libs/event-bus` and `libs/audit`. Wave 1 tests pass.
- [ ] All 5 migrations apply cleanly on a fresh DB.
- [ ] Append-only enforcement provable (integration test fails on any UPDATE/DELETE on `process_workflow_audit`).
- [ ] Happy-path replay determinism: one LC instance's event sequence replays to identical aggregate state.
- [ ] An operator (or test script) **completes one LC instance end-to-end** through the web UI: start → 4 stages → sign with 2FA → 1 photo evidence → done.
- [ ] Offline flow works: airplane mode → walk 3 stages → reconnect → 0 duplicate records, all evidence intact, final signature blocked until online.
- [ ] Audit chain validates: a script that walks `process_workflow_audit` for the test record verifies every `rowHash`.
- [ ] All five trace fields (`requestId`, `correlationId`, `traceId`, `tenantId`, `userId`) appear in every audit row and every event published by the LC flow.
- [ ] Sprint 7 telemetry fields land in Pino logs and a one-screen Grafana dashboard renders them.
- [ ] **Workflow Reality Review** (see below) executed; findings logged.
- [ ] [AGENTS.md](AGENTS.md) "Regulated Process Workflow Invariants" section accurate to the schemas actually shipped.
- [ ] [FEATURES.md](FEATURES.md) updated with Sprint 7 task statuses.

---

## Workflow Reality Review — end of Sprint 7

**Not a code review.** A 2-hour simulation session. Three people, three roles:

| Role | Played by | Brief |
| --- | --- | --- |
| Operator | Engineer A | Runs an LC checklist on a tablet on a noisy production floor. Has interrupted attention. |
| QA reviewer | Engineer B | Approves the final stage. Has 30 other batches to clear today. |
| Shift supervisor | Founder / domain SME | Drops in mid-flow to ask "where is batch ABC's LC?" |

Inputs to the simulation:

- A real LC form from a pharma plant (ideally Vizag pilot's actual checklist; otherwise a generic Schedule M tablet-compression LC).
- A production sequence: changeover → cleaning → LC → batch start.
- Weak connectivity: WiFi cuts out mid-stage for 5 minutes.
- A 409 conflict scenario: same record opened on two devices.

Findings logged in `docs/sprint-7-reality-review.md`:

- Operator friction points (which screens are slow, which buttons are unclear)
- Topology friction (did the operator find the right Zone? Did asset selection work?)
- Audit / event observation (did anything look wrong? Did the QA reviewer trust the system?)
- Offline edge cases (any data lost? Any silent overwrites? Did the DLQ help?)
- Architecture assumptions that broke under realistic load

This output drives Sprint 8 priorities far more than abstract architecture debate.

---

## Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Vertical-slice scope creep (someone "just adds witness sign") | High | Medium | Hard-invariants + safe-to-stub lists are the line. Push-back in code review on any out-of-scope addition. |
| Wave 1 lib stubs leak into Wave 2 hot paths | Medium | Medium | Every TODO stub throws `NotImplementedInSprint7Error`. Sprint 8 must replace. |
| Reality Review reveals fundamental architectural mismatch | Low | High | Architecture falsification is the **point** of the slice. A revealed mismatch is a Sprint 7 success, not a failure. Capture in `sprint-7-reality-review.md`. |
| Telemetry adds engine-time overhead | Low | Low | Telemetry is async log writes, no business-path blocking. |
| Definition seeding drift between code and DB | Medium | Medium | Seeder is idempotent; CI runs it against an ephemeral DB. |
| Operator UX not validated against real device (tablet) before Reality Review | Medium | Medium | Allocate one engineering day in Week 2 to run on the actual tablet hardware. |
| Offline queue 409 flow rarely exercised in Wave 2 (single operator) | Medium | Low | Build a two-device test scenario into Reality Review explicitly. |

---

## Dependencies / blockers

- **None blocking.** All required libs already exist and need extension only.
- **External:** none.
- **Hardware:** one Android tablet (or iPad) for the realistic UX test. If unavailable, simulate via Chrome device-mode + throttled network.

---

## What Sprint 8 inherits

After Sprint 7 lands, Sprint 8 begins with:

- One real working LC happy-path flow, deployed to staging.
- Findings from the Workflow Reality Review.
- A Grafana dashboard showing real LC timings under simulated load.
- Three foundation libs with happy-path coverage; edge-case methods exist as typed stubs.
- The `Deviation` aggregate not yet built; the `GateRejected` event lands in the audit ledger waiting for a subscriber.

Sprint 8 priorities (preview, not part of Sprint 7 scope):

- Witness / dual-signature flow on real gates
- `Deviation` aggregate + `GateRejected` subscriber
- Admin metadata-overlay UI (leaves only, per [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) Decision 8)
- Definition promotion + activation UI
- EXIF stripping beyond JPEG basics
- Replay-determinism fuzz matrix (100 random sequences)
- IPQA module (Sprint 9 originally; promoted to Sprint 8 if Reality Review is clean)

---

## Communication checkpoints

- **End of Week 0:** charters reviewed; dead-code cleanup merged. Decision point before any Wave 1 code lands.
- **End of Week 1:** Wave 1 libs exist and pass happy-path tests. Demo: a script that walks one LC instance through the engine (no UI yet).
- **End of Week 2:** Wave 2 acceptance criteria green. Live demo: operator UI walking the full LC flow.
- **Day 11 — Workflow Reality Review.** 2 hours. Findings memo same day.
- **Day 12 — Sprint 7 retro + Sprint 8 plan kickoff.**

---

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Initial foundation-first Sprint 7 plan. |
| 2026-05-26 | Founder + PM | **Superseded.** Revised to vertical-slice tracer bullet per CTO direction. Hard invariants + safe-to-stub lists added. Workflow Reality Review introduced. Telemetry baked in from day one. |
