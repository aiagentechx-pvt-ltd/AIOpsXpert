# Plan: Replace `@nestjs/schedule` with a Kubernetes-multi-replica-safe Scheduler

## Context

`apps/api` currently uses `@nestjs/schedule@^6.1.3` (registered at [apps/api/src/app.module.ts:249](apps/api/src/app.module.ts#L249)). Every replica runs every `@Cron(...)` handler — fine on a single VM, **broken under multi-replica K8s**: duplicate writes, doubled DB load, redundant event publishes, and non-deterministic audit logs (a SOC 2 control failure).

Audit of the 7 scheduled services:

| Service | File:Line | Cadence | Locked today? |
|---|---|---|---|
| Admin health score | [admin.service.ts:17](apps/api/src/modules/admin/admin.service.ts#L17) | daily 01:00 | ❌ |
| Calibration WO gen | [calibration-cron.service.ts:39](apps/api/src/modules/calibration/calibration-cron.service.ts#L39) | daily midnight | ✅ PG advisory |
| Escalation eval | [escalation-cron.service.ts:39](apps/api/src/modules/escalation/escalation-cron.service.ts#L39) | **every 5 min** | ❌ — highest impact |
| OEE rollup | [oee-cron.service.ts:37](apps/api/src/modules/oee/oee-cron.service.ts#L37) | daily midnight | ❌ |
| PM auto-gen | [pm-cron.service.ts:31](apps/api/src/modules/preventive-maintenance/pm-cron.service.ts#L31) | hourly | ✅ |
| Predictive risk | [predictive-cron.service.ts:31](apps/api/src/modules/predictive/predictive-cron.service.ts#L31) | daily midnight | ❌ |
| FX sync (stub) | [exchange-rate-sync.service.ts:8](apps/api/src/cron/exchange-rate-sync.service.ts#L8) | (commented) | ❌ |

## Decision (user-confirmed)

| Component | Choice |
|---|---|
| Queue backend | **Redis** (BullMQ) — reuses existing ioredis wiring in `libs/cache/src` |
| Deployment | **Separate worker pods** (`api` + `api-worker` Deployments from one image) |
| Dashboard | **Bull Board** at `/admin/queues` |
| Retry strategy | Exponential backoff |
| Failed jobs | **DLQ queues** (unify with existing `ConnectorDlq` interface) |
| Scheduling | **Repeatable jobs** (replace every `@Cron` decorator) |
| Locking | **BullMQ-native** (jobId dedupe across replicas; no app-level lock) |
| Metrics | Prometheus + Grafana via the existing [MetricsService](apps/api/src/common/metrics/metrics.service.ts) |
| Long-term | Temporal migration optional, not in this plan |

**Critical architectural note:** **Kafka ≠ BullMQ replacement.** They are complementary:
- **Kafka = event bus** (already partially wired at `libs/event-bus/src/index.ts` — publish-only today; consume-side TODO).
- **BullMQ = task execution** (cron, retries, DLQ, priority).

This plan covers task execution only. Event-streaming maturation is Phase 3 and runs in parallel — it does not replace BullMQ.

## Architecture maturity path

- **Phase 0 (Hotfix)** — PG advisory-lock retrofit on the 5 unlocked crons. Ship this week.
- **Phase 1 (BullMQ adoption)** — replace `@nestjs/schedule` with BullMQ. Worker pods, repeatable jobs, exponential backoff, DLQ, Bull Board.
- **Phase 2 (Production-grade)** — queue metrics + Grafana dashboard, OpenTelemetry tracing, priority queues, rate limiting.
- **Phase 3 (Event-driven complement)** — finish Kafka consume-side. Kafka for event streaming, BullMQ for task execution. Both run.

---

## Phase 0 — Hotfix: lock the 5 unlocked crons (ship first)

**Goal**: stop duplicate firings under multi-replica deploy this week **without** adopting new infra. Pattern already proven by `calibration-cron` and `pm-cron`.

Reuse [DistributedLockService.tryAcquireLock](libs/database/src/services/distributed-lock.service.ts#L34) (PG advisory locks; injected globally at [app.module.ts:713](apps/api/src/app.module.ts#L713)). Copy the wrapper pattern verbatim from [calibration-cron.service.ts:43](apps/api/src/modules/calibration/calibration-cron.service.ts#L43).

Files to modify:

1. [admin.service.ts:17](apps/api/src/modules/admin/admin.service.ts#L17) — lock key `admin-health-score-global`.
2. [escalation-cron.service.ts:39](apps/api/src/modules/escalation/escalation-cron.service.ts#L39) — lock key `escalation-eval-global`. **Biggest win** (every 5 min).
3. [oee-cron.service.ts:37](apps/api/src/modules/oee/oee-cron.service.ts#L37) — lock key `oee-rollup-global`.
4. [predictive-cron.service.ts:31](apps/api/src/modules/predictive/predictive-cron.service.ts#L31) — lock key `predictive-risk-global`.
5. [exchange-rate-sync.service.ts:8](apps/api/src/cron/exchange-rate-sync.service.ts#L8) — lock key `fx-sync-global`.

Metric add in [metrics.service.ts](apps/api/src/common/metrics/metrics.service.ts):
- `mms_cron_lock_acquired_total{job}` (Counter).
- `mms_cron_lock_contended_total{job}` (Counter).

Tests: extend each module's `*.spec.ts` — simulate two concurrent invocations; assert one acquires, one bails, both release the QueryRunner.

Ship as a standalone PR. PG advisory locks are removed in Phase 1 once BullMQ-native dedupe owns the problem.

---

## Phase 1 — BullMQ adoption

### Topology

- **Two K8s Deployments** from the same image, distinguished by env `SCHEDULER_ROLE`:
  - `api` pods (`SCHEDULER_ROLE=api`) — serve HTTP, **no workers**, only enqueue.
  - `api-worker` pods (`SCHEDULER_ROLE=worker`) — run BullMQ `Worker`s, no HTTP listener.
- **Two queues, not seven** — consolidated by business domain with **job-name routing** inside each queue:
  - `maintenance-jobs` — PM, calibration, predictive, OEE, escalation. Job names: `pm.generate`, `calibration.generate-wo`, `predictive.daily-risk`, `oee.daily-rollup`, `escalation.evaluate`.
  - `system-jobs` — admin-rollup, fx-sync, audit-mirror. Job names: `admin.health-score`, `fx.sync`, `audit.mirror`.
  - `integration-jobs` — reserved for Phase 3 (outbound webhooks, notification fanout, third-party sync).
  - Rationale: 40 micro-queues fragment worker-pool config, observability, and rate-limiting. Job-name routing inside a small set of queues is the standard enterprise pattern.
- **One repeatable job per (queue, job-name) pair** registered at bootstrap via `addJobScheduler`. `jobId = ${queue}:${jobName}:${cron-slot-iso}` so duplicate enqueues across replicas dedupe natively in Redis.
- **Connection**: dedicated `IORedis` per pod with `maxRetriesPerRequest: null, enableReadyCheck: false` (BullMQ requirement). Reuse `REDIS_URL` but **use Redis DB 1** for queues (DB 0 stays cache).

### Tenant fairness

Heavy crons (PM, calibration, predictive) iterate per tenant. Without fairness, a tenant with 10k assets blocks all smaller tenants.

Pattern:

- The scheduler-level repeatable job is a **dispatcher**, not a worker. Its only job is to enqueue one **child job per tenant** onto the same queue with a separate job name (`pm.generate-for-tenant`).
- Child jobs are processed with `worker.concurrency = N` (e.g. 4) so multiple tenants run in parallel.
- BullMQ Pro / fair scheduling is unnecessary at our scale; FIFO + concurrency gives effective round-robin once the dispatcher fans out.
- A **per-tenant priority bump** (`{ priority: tenant.tier === 'enterprise' ? 1 : 5 }`) accelerates enterprise tenants without starving others.
- Per-tenant DLQ: failed child jobs are tagged with `data.tenantId`; the DLQ replay tool filters by tenant so one tenant's bad data doesn't gate replay of the rest.

### New files

- `apps/api/src/scheduler/scheduler.module.ts` — `BullModule.forRootAsync` + queue registrations.
- `apps/api/src/scheduler/scheduler.bootstrap.ts` — `@OnModuleInit` registers repeatable jobs idempotently.
- `apps/api/src/scheduler/processors/{escalation,pm,calibration,oee,predictive,admin-rollup,fx-sync}.processor.ts` — `@Processor()` classes. Thin wrappers; each delegates to the existing cron service's new `runOnce()` method. Gated by `SCHEDULER_ROLE === 'worker'`.
- `apps/api/src/scheduler/audit-mirror.service.ts` — nightly mirror of `getJobs(['completed','failed'])` from Redis → Postgres `audit_job_runs` (SOC 2 / ISO 27001 evidence; Redis can evict).
- `libs/database/src/entities/audit-job-run.entity.ts` — new entity (job_id, queue, status, started_at, finished_at, attempts, last_error, run_data jsonb).
- `libs/database/src/migrations/<ts>-AddAuditJobRunsTable.ts` — table + index `(queue, started_at)`.
- `docs/runbooks/scheduler.md` — paging, force-run, DLQ replay, rollback procedure (full DR section below).
- `docs/architecture/idempotency.md` — per-job contract (business key / transactional guard / semantic dedupe / replay tolerance). Mandatory pre-merge checklist for any new processor.
- `k8s/api.deployment.yaml` and `k8s/api-worker.deployment.yaml` — two Deployments, `terminationGracePeriodSeconds: 60`.
- `docker-compose.scheduler.yml` — local 3-worker multi-replica simulation for verification.

### Files to modify

- [apps/api/src/app.module.ts:249](apps/api/src/app.module.ts#L249) — register `SchedulerModule` alongside `ScheduleModule.forRoot()` during cutover; remove `ScheduleModule` at end of Phase 1.
- [apps/api/package.json](apps/api/package.json) — add `bullmq`, `@nestjs/bullmq`, `@bull-board/nestjs`, `@bull-board/express`. Remove unused `redlock@5.0.0-beta.2` (replaced by BullMQ's internal dedupe).
- The 7 cron files above — **strip the `@Cron(...)` decorator** and expose the work as `runOnce(): Promise<void>`. The processor calls that method. PG advisory locks from Phase 0 are removed here (BullMQ owns dedupe via jobId).
- [apps/api/src/common/metrics/metrics.service.ts](apps/api/src/common/metrics/metrics.service.ts) — add `mms_job_duration_seconds` (Histogram, labels: queue, status), `mms_job_failures_total` (Counter, labels: queue, reason), `mms_job_active` (Gauge, labels: queue), `mms_job_delayed` (Gauge, labels: queue).
- [docs/runbooks/observability.md](docs/runbooks/observability.md) — append "Scheduler" section.

### Coexistence flag

Per-cron env flag `SCHEDULER_<NAME>_DRIVER=bull|legacy` (e.g. `SCHEDULER_ESCALATION_DRIVER=bull`). Default `legacy` for the cutover window. Each legacy `@Cron` handler checks the flag and `return`s early when set to `bull` so it no-ops while the BullMQ processor runs. Migrate one queue at a time; rollback = unset env var.

### Cutover order (low-risk first)

1. `fx-sync` (stub).
2. `predictive-risk` (idempotent).
3. `oee-rollup` (upsert tolerates dup).
4. `admin-rollup`.
5. `escalation` (highest-frequency win — every 5 min).
6. `pm` and `calibration` last (already lock-protected, least urgency).

### Idempotency, retry, DLQ

- **jobId dedupe**: `${queue}:${cron-slot-iso}` — BullMQ refuses duplicate jobIds across all producer replicas. **This replaces the PG advisory lock** — BullMQ-native locking per the user's stack decision.
- **Retries**: `{ attempts: 3, backoff: { type: 'exponential', delay: 30_000 } }` default. Escalation overrides to `{ attempts: 1 }` (fail loud — duplicates here are worse than a missed run).
- **DLQ**: BullMQ keeps failed jobs by default (`removeOnFail: { age: 7d, count: 1000 }`). Wire BullMQ's failed set through the existing `ConnectorDlq` interface so the DLQ surface stays unified.
- **Long-job lock**: `lockDuration: 90_000` (90 s). PM and calibration processors must `job.updateProgress(...)` periodically to extend.
- **Concurrency**: `worker.concurrency = 1` per queue per pod for daily jobs. `escalation` queue: `concurrency = 4`. HPA scales replicas, not concurrency.

### Audit trail (SOC 2 / ISO 27001)

Redis is ephemeral. `audit-mirror.service.ts` is itself a BullMQ repeatable job that nightly reads completed + failed jobs from each queue and inserts into `audit_job_runs` (7-year retention via Postgres). Alert if Redis queue DB's `maxmemory-policy` is not `noeviction`.

### Bull Board

Mount at `GET /admin/queues` behind existing admin auth.

### Idempotency architecture

Retries make duplicate execution inevitable. `jobId` dedupes the enqueue side; the **handler must also be idempotent**. New doc `docs/architecture/idempotency.md` lists, per job, the four contracts:

| Contract | Mechanism | Example |
|---|---|---|
| **Business uniqueness key** | Stable identifier the job derives from its inputs (NOT from `Date.now()`) | `pm.generate-for-tenant` → key = `(tenantId, scheduleId, slotIso)` |
| **Transactional guard** | DB-level `UNIQUE` constraint + `INSERT ... ON CONFLICT DO NOTHING` (or `DO UPDATE` for upserts) | `work_order(tenant_id, source_schedule_id, slot_iso)` |
| **Semantic dedupe** | Soft check in the handler before side-effects (e.g. "already-sent" markers for notifications) | Don't email twice for the same SLA breach in 24h |
| **Replay tolerance** | Running the same job twice produces the same end-state (no counters, no append-only side-effects unless deduped) | OEE upsert ON `(asset_id, date)` |

Each new processor in `apps/api/src/scheduler/processors/*.processor.ts` MUST have a JSDoc block declaring all four. Code review checklist.

Existing call sites to back-fill the contract on:

- [calibration-cron.service.ts:43](apps/api/src/modules/calibration/calibration-cron.service.ts#L43) — already idempotent; document the key (`tenant_id + calibration_schedule_id + slot_iso`).
- [pm-cron.service.ts:31](apps/api/src/modules/preventive-maintenance/pm-cron.service.ts#L31) — already has `recoverMissedExecutions`; document replay semantics.
- [oee-cron.service.ts:37](apps/api/src/modules/oee/oee-cron.service.ts#L37) — relies on upsert; add an explicit `UNIQUE(asset_id, oee_date)` constraint if absent.
- [predictive-cron.service.ts:31](apps/api/src/modules/predictive/predictive-cron.service.ts#L31) — currently publishes redundant events; add a semantic-dedupe check before publishing `PredictiveRiskDetected`.

### Queue saturation protections

- **Rate limiting** (Phase 2): `Queue({ limiter: { max, duration } })` on `integration-jobs` (e.g. WhatsApp 80 msg/sec cap). Maintenance and system queues stay unlimited.
- **Backpressure on enqueue**: dispatchers check `queue.getWaitingCount()` before fanning out per-tenant child jobs. If > threshold (e.g. 10× concurrency), defer remaining tenants to the next slot — better to lag than to OOM.
- **Bounded retention**: `removeOnComplete: { age: 24h, count: 5000 }`, `removeOnFail: { age: 7d, count: 1000 }`. Audit-mirror runs nightly before the 7-day failed window expires.
- **Per-queue circuit breaker**: if failure rate > 50% over 10 min, pause queue + page on-call. Implement via `QueueEvents.on('failed')` watcher in `scheduler-health.service.ts`.

---

### Disaster recovery runbook (`docs/runbooks/scheduler.md`)

Sections to ship with Phase 1:

1. **Redis snapshot recovery**
   - Managed Redis must have RDB snapshots every 6h + AOF append-only on.
   - Recovery procedure: restore snapshot → start one API replica only → run `scheduler.bootstrap.ts` once → verify repeatable jobs registered via `bullmq.repeatableJobs` → scale workers back up.
   - Acceptance: time-to-recover < 15 minutes.

2. **Queue replay after outage**
   - Repeatable jobs auto-resume from `next-fire-at` after Redis is back; **missed slots are NOT auto-caught-up**.
   - Decision matrix per queue:
     - Maintenance jobs (`pm.generate`, `calibration.generate-wo`) → catch up via the existing PM `recoverMissedExecutions` orchestrator + a similar one for calibration. Documented per-job.
     - System jobs (`admin.health-score`, `fx.sync`) → skip the missed slot (next-day run is sufficient).
     - Escalation → skip (the 5-min loop will pick up overdue tasks on next run).
   - Operator command: `npm run scheduler:replay -- --queue=maintenance-jobs --from=ISO --to=ISO --dry-run`.

3. **Orphaned repeatable jobs**
   - On deploys, stale schedulers can linger in Redis if a queue is renamed or removed.
   - Bootstrap must call `queue.removeJobScheduler(name)` for every key no longer in the canonical list before adding new ones.
   - Audit command: `npm run scheduler:list-repeatables` — must match the canonical list in `scheduler.bootstrap.ts`. Hourly self-check alert if drift detected.

4. **Duplicate scheduler bootstrap**
   - Two services accidentally registering the same repeatable jobName is a real failure mode (e.g. api + api-worker both bootstrap → two schedules → silent double-fire).
   - Fix: bootstrap ONLY runs when `SCHEDULER_ROLE=api` (the API pod owns the schedule). Worker pods only consume.
   - Defensive: `addJobScheduler` is idempotent on `jobSchedulerId`; we use a deterministic ID per job-name so a duplicate call is a no-op.
   - Acceptance test: spin two API pods locally; assert `queue.getJobSchedulers()` returns exactly N entries (N = canonical count).

5. **Migration rollback**
   - Per-queue env flag `SCHEDULER_<NAME>_DRIVER=bull|legacy` is the rollback lever.
   - Procedure: unset flag (defaults to `legacy`) → restart api pods → legacy `@Cron` paths re-activate. Workers are unaffected (they just stop receiving jobs for that queue).
   - Full rollback (revert to `@nestjs/schedule` everywhere): unset all flags + scale `api-worker` deployment to 0 replicas. `ScheduleModule` stays in the binary through Phase 1, removed only after Phase 2 stable.

---

## Phase 2 — Production-grade hardening

(Sequenced after Phase 1 is stable on all 7 queues.)

- **Queue metrics dashboard**: Grafana board built on the `mms_job_*` metrics added in Phase 1. One panel per metric per queue. Three alerts: queue backlog > 100, job failure rate > 5% over 10 min, no completion in 2× cron interval (drift canary).
- **OpenTelemetry tracing**: span-per-job, parent context propagated through the BullMQ `Job.data.traceContext` field, child spans inside processors. Hook into the existing tracing bootstrap at [apps/api/src/common/tracing/tracing.ts](apps/api/src/common/tracing/tracing.ts).
- **Priority queues**: switch hot queues (e.g. `escalation`) to `Queue({ defaultJobOptions: { priority: 1..10 } })`. Per-tenant escalations bumped on SLA breach.
- **Rate limiting**: `Queue.setRateLimit({ max: N, duration: 1000 })` on outbound-side queues (e.g. when integrating with vendor APIs that have rate caps).

### Files to modify (Phase 2)

- [apps/api/src/common/tracing/tracing.ts](apps/api/src/common/tracing/tracing.ts) — extend OTel propagation to BullMQ.
- `apps/api/src/scheduler/processors/*.processor.ts` — wrap handlers in OTel spans.
- `apps/api/src/scheduler/scheduler.module.ts` — add priority + rate-limit config per queue.
- `docs/runbooks/observability.md` — Grafana dashboard JSON.

---

## Phase 3 — Event-driven complement (Kafka)

(Sequenced after Phase 2; runs in parallel with BullMQ.)

**Position**: Kafka and BullMQ are **complementary**, not alternatives.
- **Kafka** = event streaming bus (cross-service domain events, fan-out, replay, multi-consumer).
- **BullMQ** = task execution (cron, retries, DLQ, priority, single-consumer-per-job).

Today `libs/event-bus/src/index.ts` has a `KafkaEventBus` for **publish only**. Phase 3 finishes the consume side.

### Work in Phase 3

- Implement consumer groups in `libs/event-bus/src/index.ts` (currently `subscribe` is "not implemented" — see line ~149 per audit).
- Wire `IotAutomationSubscriber`, `NotificationSubscriber`, `AutomationEventHandler` through Kafka consumer groups when `KAFKA_BROKERS` is set; in-memory bus stays the fallback for local dev.
- Optionally: events that arrive on Kafka can enqueue BullMQ jobs (e.g. `WorkOrderCreated` event → enqueue a `notification` BullMQ job). This is the canonical enterprise pattern — event arrives, task dispatches.

### Anti-pattern in Phase 3

Do **not** use Kafka as a cron replacement (no scheduled message support). Do **not** use BullMQ as a domain event bus (single-consumer-per-job semantics break fan-out). Keep the boundary clean.

---

## Existing utilities to reuse (do NOT reinvent)

- [DistributedLockService](libs/database/src/services/distributed-lock.service.ts#L10) — Phase 0 only; removed when BullMQ owns dedupe.
- [CacheService.create](libs/cache/src/index.ts#L135) — pattern for Redis URL resolution; reuse the factory but use a **different DB index** for queues.
- [MetricsService](apps/api/src/common/metrics/metrics.service.ts) — add the 4 new metrics here, don't create a new metrics module.
- [verifyAuditChain](libs/audit/src/index.ts) — extend the audit-job-runs mirror into the hash-chain audit log for unified SOC 2 evidence.
- [ConnectorDlq](apps/api/src/modules/integration/connector-reliability.service.ts) — wrap BullMQ failed jobs so the DLQ surface stays unified.
- Calibration locking pattern at [calibration-cron.service.ts:43](apps/api/src/modules/calibration/calibration-cron.service.ts#L43) — copy verbatim for Phase 0.
- [Tracing bootstrap](apps/api/src/common/tracing/tracing.ts) — extend in Phase 2 for job-level spans.
- [KafkaEventBus](libs/event-bus/src/index.ts) — finish in Phase 3.

---

## Verification

### Phase 0
- `npx nx test api --testPathPattern="cron"` — unit tests assert one lock-acquired + one lock-contended on parallel invocations.
- Local multi-process simulation: `docker-compose up --scale api=2`, inspect logs over 6 minutes — only one container logs each escalation cycle.
- Prometheus: `rate(mms_cron_lock_contended_total[10m]) > 0` proves Phase 0 is doing work in a multi-replica deploy.

### Phase 1 (per-queue cutover)
- Flip `SCHEDULER_<NAME>_DRIVER=bull` for one queue. Watch Bull Board for the next scheduled slot. Assert exactly one `completed` job per slot.
- Verify the legacy `@Cron` path early-returns (absence of its log lines).
- Failure injection: `redis-cli debug sleep 30` mid-run; assert BullMQ retries within backoff and the job completes.
- Pod-kill: `kubectl delete pod api-worker-xxx` mid-job; assert reclaim by another worker within `lockDuration` and exactly one final `completed`.
- Idempotency proof: script that enqueues the same `jobId` 100×; assert 1 executed run.
- Shadow-run a cron in both schedulers for 24h, diff outputs.

### Phase 2
- OTel: each job appears as a span in Honeycomb / Tempo with parent context.
- Grafana board imports cleanly; three alerts fire on synthetic test scenarios.
- Priority test: enqueue a priority-1 escalation while concurrent priority-5 jobs run; priority-1 starts within one polling interval.

### Phase 3
- Kafka consumer-group rebalance test: kill a consumer; assert another consumer takes over the partition within session-timeout.
- Cross-pattern: synthetic `WorkOrderCreated` event lands on Kafka → BullMQ `notification` job enqueues → job completes; one event, one job, one notification.

---

## Risk register

| Risk | Mitigation |
|---|---|
| Redis outage halts every cron | Managed Redis with replica + alert; Phase 0 PG advisory locks stay available via feature-flag fallback for one release post-Phase-1 |
| Long PM/calibration jobs exceed `lockDuration` | `job.updateProgress(...)` heartbeat-extends; tune `lockDuration` per queue |
| Audit-trail gaps from Redis eviction | Nightly Postgres mirror to `audit_job_runs` (7-year retention); alert on `maxmemory-policy != noeviction` for queue DB |
| Worker pod crash-loop poisons a queue | Circuit breaker: pause queue + page on-call if failure rate > 50% over 10 min |
| Double-running during cutover (legacy + bull both active) | Feature-flag check is the FIRST line of each legacy `@Cron` handler — never skipped; rollback = unset env var |
| Phase 3 confusion: Kafka adopted as a cron replacement | This plan + the runbook explicitly mark Kafka and BullMQ as complementary, not substitutes |

---

## Anti-pattern to avoid

Do **not** keep `@nestjs/schedule` enabled in every API replica and rely on "DB upsert deduplicates duplicate writes." That's exactly what `oee-cron.service.ts` and `predictive-cron.service.ts` do today — it masks duplicate work, doubles tenant-loop DB load, and produces **non-deterministic audit logs** (two completion events for one logical run), a direct SOC 2 control failure. Either lock it (Phase 0) or move it to a single-consumer queue (Phase 1). Never both replicas, never silent dedupe. And in Phase 3, do not blur the line between Kafka (event bus) and BullMQ (task execution).
