# ADR-0010 — Offline-First Mobile Sync: Idempotency, Attachment-First, Conflict UI, DLQ

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising patterns required for production hardening)
- **Scope:** Every mobile-app mutation that may originate offline (`apps/mobile`, `apps/MobileNew`)
- **Related:** [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 7 (per-gate offline policy), [feedback_offline_sync_hardening](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/feedback_offline_sync_hardening.md)

---

## Context

Indian factory floors have intermittent connectivity. Shielded production areas, basement workshops, cleanrooms, and remote field sites routinely lose WiFi for minutes to hours. The mobile app must continue working — operators must be able to capture inspections, complete tasks, file work requests, and record downtime offline, then sync when connectivity returns.

The naïve offline-sync pattern — queue mutations locally and replay them in order on reconnect — fails in production for five reasons:

1. **Network flakes cause duplicates.** A request that succeeded on the server but never returned to the client gets replayed and creates a second WO.
2. **Photos uploaded with the mutation body bloat payloads and fail.** A 5 MB photo embedded in JSON dies on a 2G connection.
3. **Concurrent edits cause silent overwrites.** Supervisor approves a task online while a technician completes it offline; whichever syncs last wins, and the other change is lost — no audit trail.
4. **Failures vanish.** A poisoned mutation retries forever or is dropped silently; operators do not know their work was lost.
5. **Background sync stops with the app.** If sync only happens while the app is foregrounded, operators must remember to open the app — they will not.

A single silent overwrite or a single lost calibration record destroys trust and triggers compliance review.

## Decision

Five hardening patterns are mandatory for every offline-capable mutation path. None are optional.

### 1. Idempotency keys on every mutation

- Mobile generates a UUIDv4 **before** the network call and stores it on the queued mutation.
- Server endpoints accept `X-Idempotency-Key` header.
- Persistence uses `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING RETURNING *` (or an equivalent compound key including `tenant_id`).
- Replays after a flaky network are safe no-ops, not duplicates.
- **Required on:** WO create, task transitions, calibration records, downtime reports, inventory usage, incident reports, e-signed gate transitions (where permitted by per-gate offline policy), evidence upload metadata.
- Idempotency keys live for at least 30 days server-side. Replays older than that are treated as new requests with a warning.

### 2. Attachment-first upload pattern

- Photos / videos / voice notes are uploaded to S3 (or equivalent blob store) via presigned URLs **before** the metadata mutation.
- The mutation body references the S3 object key — never embeds the binary.
- If the S3 upload succeeds but the metadata mutation fails: retry the mutation only, never re-upload the blob.
- Offline placeholders (`local://photo-uuid`) are replaced with the real S3 key on first successful upload; the queued mutation is rewritten in place before being sent.
- Critical paths: `apps/mobile/src/offline/upload-queue.ts`, `apps/api/src/modules/uploads/`.
- Hash-on-capture per [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 11.

### 3. Conflict UI — never silent overwrite

- Mutations carry an `expectedVersion` (see [ADR-0003](ADR-0003-repository-pattern.md) optimistic concurrency).
- Server returns HTTP 409 on version mismatch.
- Mobile **stops auto-retry** on 409. The mutation enters a `Needs Resolution` state on the device.
- Three-way merge UI presents: server state, local change, base version. User picks one or annotates and re-submits.
- The user's decision is logged in `conflict_resolution_log` (tenant-scoped, audit-grade) with the chosen branch, reason text, and resolving user ID.
- "Force overwrite" is allowed but requires an explicit confirm modal and writes its own audit row.

### 4. Visible local Dead-Letter Queue

- Mutations that fail non-retryably (4xx other than 409, or exceed the retry budget) move to a local DLQ table in the device's SQLite store.
- A persistent badge on the mobile app shell shows DLQ count: "3 items need attention."
- DLQ inspector screen: per-item details, error reason, retry button, discard button.
- Discard requires confirmation and logs to `conflict_resolution_log`.
- DLQ items are tenant-scoped; switching tenant on the device hides the other tenant's DLQ.

### 5. OS-level background sync

- **Android:** WorkManager with `NetworkType.CONNECTED` constraint, `setBackoffCriteria` exponential.
- **iOS:** BGTaskScheduler (`BGAppRefreshTask` + `BGProcessingTask`).
- Opportunistic sync when the app is not foregrounded; budget < 30 seconds per task to fit platform constraints.
- Sync does not require the app to be open.
- Battery-aware: defer non-critical sync on low battery / metered network unless user opts in.

### Drain order on reconnect

- FIFO by `enqueued_at` within an aggregate (preserves causal order: cannot complete a task before creating its parent WO).
- Cross-aggregate ordering is not preserved (per [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 5).
- Failed items move to DLQ; subsequent items in the same aggregate are blocked until DLQ resolution or discard.

### Sync engine architecture

`apps/mobile/src/offline/sync-engine/`:

- **Queue store** — SQLite table with one row per pending mutation (`id`, `aggregate_id`, `idempotency_key`, `method`, `path`, `body`, `expected_version`, `attempt_count`, `next_retry_at`, `status`).
- **Retry policy** — exponential backoff with full jitter, max 5 attempts on 5xx / network errors, then move to DLQ.
- **Status reporter** — emits per-mutation state changes to the UI so badges and screens are reactive.

### Server-side requirements

- Every regulated endpoint accepts `X-Idempotency-Key` and persists it with the resulting record.
- Conflict responses include enough state to power the merge UI (server version, current value summary).
- Audit ledger includes `idempotency_key` for traceability.

## Strictly forbidden

- Silently overwriting on 409 (loss-of-update is worse than failed sync).
- Re-uploading an attachment that already succeeded.
- Replaying a mutation without an idempotency key.
- Hiding DLQ items from the user.
- Embedding binary data in mutation request bodies.
- Foreground-only sync.

## Alternatives considered

- **CRDT-based sync** (automerge, yjs). Strong story for collaborative editing; over-engineering for our mutation patterns which are mostly status transitions and form submissions. Rejected for v1; may revisit for whiteboard-style features.
- **Operational Transform.** Same trade-off; rejected.
- **Last-write-wins everywhere.** Catastrophic for regulated records. Rejected.
- **Replay log shipped to server and replayed there.** Heavier protocol, harder to merge with online clients. Rejected.

## Consequences

**Positive**
- Trust: operators never lose work silently.
- Compliance: every conflict resolution is audited.
- Bandwidth-friendly: attachment-first means metadata mutations are tiny.
- Resilient: network flakes do not cause duplicates.
- True offline: app works for hours without connectivity.

**Negative / Costs**
- Storage on device: queue + DLQ can grow under sustained offline use. Mitigated by per-tenant size limits and stale-item warnings.
- Complexity: conflict UI is significant design + test work.
- Server endpoints must be idempotent and version-aware — adds discipline to every new mutation endpoint.

## Enforcement

- Integration test: every new mutation endpoint must accept `X-Idempotency-Key` and survive a duplicate replay test.
- Code review: any mobile mutation that bypasses the queue (direct `fetch`) is rejected unless it is an idempotent read.
- QA scenario: airplane mode → 20 mutations → reconnect → assert exactly 20 server-side records.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised offline-sync hardening as ADR. |
