# Scheduler Runbook

Owner: Platform / on-call. Last updated: 2026-12-29.

## What this covers

BullMQ-based job scheduler that replaces `@nestjs/schedule` for multi-replica Kubernetes deployments. Three queues (`maintenance-jobs`, `system-jobs`, `integration-jobs`), thin processors, repeatable jobs registered at boot, Redis DB 1.

```text
┌──────────────────┐    upsertJobScheduler    ┌───────────────────────┐
│ api pods         │  ──────────────────────▶ │ Redis (BullMQ, DB 1)  │
│ SCHEDULER_ROLE=  │                          │  - maintenance-jobs   │
│ api              │                          │  - system-jobs        │
│                  │                          │  - integration-jobs   │
└──────────────────┘                          └───────────────────────┘
                                                   ▲
                                                   │ poll + lock + execute
                                                   │
                                              ┌────┴─────────────┐
                                              │ api-worker pods  │
                                              │ SCHEDULER_ROLE=  │
                                              │ worker           │
                                              └──────────────────┘
                                                   │
                                                   ▼
                                     audit-mirror (nightly)
                                                   │
                                                   ▼
                                       Postgres `audit_job_runs`
                                       (7-year retention)
```

### What each role does

| `SCHEDULER_ROLE` | Registers the schedules | Adds jobs | Takes jobs from the queues |
|---|---|---|---|
| `api` | yes | yes | no |
| `worker` | no | yes | yes |
| `all`, not set or any other value | yes | yes | yes |

The role is read once, at the start: restart the pod after you change it. When only `api` pods run, jobs
wait in the queue until a `worker` pod starts.

## Daily operations

### Switch on Bull Board

Bull Board, the queue admin page, is off by default: `/admin/queues` returns 404. Set
`QUEUE_ADMIN_ENABLED=true` and restart the api to mount it. Every step in this runbook that uses
Bull Board needs it switched on.

The page has no sign-in of its own: anyone who can open it can read, retry and remove jobs. Switch it
on only on a host the internet cannot reach, and switch it off again when you are done.

### Force-run a job

```powershell
# Open Bull Board at https://<api-host>/admin/queues (it must be switched on, see above)
# Click queue -> repeatable jobs -> "Run now"
# Or via redis-cli (requires worker pod running):
redis-cli -n 1 XADD bull:maintenance-jobs:jobs * name escalation.evaluate
```

### Pause / resume a queue

```javascript
// from a Node REPL inside an api pod:
const queue = await app.get('BullQueue_maintenance-jobs');
await queue.pause();   // Workers drain, no new jobs start
await queue.resume();  // Resumes processing
```

### DLQ replay (failed jobs)

```javascript
// inside Bull Board UI: failed → retry-all
// or programmatically:
const queue = app.get('BullQueue_maintenance-jobs');
const failed = await queue.getJobs(['failed']);
for (const job of failed) await job.retry();
```

## Phase 1 cutover order

Flip one queue at a time via env var. Default `legacy`; flip to `bull` to hand the job to BullMQ.

```text
SCHEDULER_FX_DRIVER=bull          # ← step 1 (stub, lowest risk)
SCHEDULER_PREDICTIVE_DRIVER=bull  # ← step 2 (idempotent)
SCHEDULER_OEE_DRIVER=bull         # ← step 3 (upsert tolerates dup)
SCHEDULER_ADMIN_DRIVER=bull       # ← step 4
SCHEDULER_ESCALATION_DRIVER=bull  # ← step 5 (biggest win — every 5 min)
SCHEDULER_PM_DRIVER=bull          # ← step 6
SCHEDULER_CALIBRATION_DRIVER=bull # ← step 7
SCHEDULER_ASSET_HEALTH_DRIVER=bull # ← step 8 (set it on api and api-worker together, or both ways run)
SCHEDULER_AUDIT_MIRROR_DRIVER=bull # ← required for nightly Postgres mirror
```

Verification after each flip:
1. Bull Board shows the new repeatable job at its next slot.
2. Legacy `@Cron` handler logs are absent (the early-return is hit).
3. `mms_job_duration_seconds_count{queue="maintenance-jobs",job="..."}` increments.
4. No duplicate writes (e.g. `SELECT count(*) FROM oee_records WHERE date = CURRENT_DATE - 1` returns 1× number-of-machines, not 2×).

## Disaster recovery

### 1. Redis snapshot recovery

```powershell
# Managed Redis should have RDB snapshots every 6h + AOF on
# Recovery procedure:
1. Restore Redis from latest snapshot.
2. Scale api-worker to 0 replicas: kubectl scale deploy api-worker --replicas=0
3. Scale api to 1 replica: kubectl scale deploy api --replicas=1
4. Let the surviving api pod re-register repeatable jobs (idempotent via scheduler.bootstrap.ts).
5. Verify in Bull Board that the 9 repeatable jobs are present.
6. Scale workers and api back up.
```

Acceptance: time-to-recover < 15 min.

### 2. Queue replay after outage

Repeatable jobs auto-resume from their next fire-time. **Missed slots are NOT auto-caught-up.**

Decision per queue:

| Queue | Missed-slot policy |
|---|---|
| `pm.generate` | Catch up via the orchestrator's `recoverMissedExecutions` (already there). |
| `calibration.generate-wo` | Catch up — calibration compliance window is wider than 1 day. |
| `escalation.evaluate` | Skip — next 5-min slot picks up overdue tasks. |
| `oee.daily-rollup` | Skip — yesterday's data is already in the past; manual re-run via Bull Board for the affected dates. |
| `predictive.daily-risk` | Skip — next-day run captures the deltas. |
| `asset-health.daily` | Skip — the next night computes every asset. To repeat it on the same day, retry the tenant's job in Bull Board, or remove it first: BullMQ ignores a second job with the same id. Assets that have a score of that day are skipped. |
| `admin.health-score` | Skip — informational. |
| `fx.sync` | Skip — manually trigger if exchange-day boundary was missed. |
| `audit.mirror` | Catch up — SOC 2 evidence integrity. |

### 3. Orphaned repeatable jobs

If a queue is renamed or a job removed, stale schedulers may linger in Redis.

```powershell
# Audit:
redis-cli -n 1 KEYS "bull:*:repeat:*"
# Expected: matches the canonical list in scheduler.constants.ts:JOB
# Bootstrap already removes stale schedulers (see scheduler.bootstrap.ts:registerAllSchedulers)
```

### 4. Duplicate scheduler bootstrap

Failure mode: two services accidentally bootstrap the same scheduler → silent double-fire.

Defenses already in place:
- `upsertJobScheduler(jobName, …)` is idempotent on the deterministic `jobName` ID.
- Bootstrap runs only when `SCHEDULER_ROLE` is `api` or `all`. Worker pods skip registration.

Acceptance test:
```powershell
# Run two api pods (SCHEDULER_ROLE=api) locally for 1 minute, then:
docker exec <api1> redis-cli -n 1 -p 6379 KEYS "bull:maintenance-jobs:repeat:*"
docker exec <api2> redis-cli -n 1 -p 6379 KEYS "bull:maintenance-jobs:repeat:*"
# Both should return the same exact key count = canonical job count
```

### 5. Migration rollback (BullMQ → @nestjs/schedule)

Per-queue: unset the `SCHEDULER_<NAME>_DRIVER` env var → restart api pods. Legacy `@Cron` reactivates.

Full rollback:
```powershell
kubectl set env deploy api SCHEDULER_FX_DRIVER- SCHEDULER_PREDICTIVE_DRIVER- SCHEDULER_OEE_DRIVER- SCHEDULER_ADMIN_DRIVER- SCHEDULER_ESCALATION_DRIVER- SCHEDULER_PM_DRIVER- SCHEDULER_CALIBRATION_DRIVER- SCHEDULER_ASSET_HEALTH_DRIVER-
kubectl scale deploy api-worker --replicas=0
# Without workers the api pods must take the jobs themselves: integration-jobs has no legacy cron
kubectl set env deploy api SCHEDULER_ROLE=all
# Restart api pods; legacy crons resume
kubectl rollout restart deploy api
```

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Job X failed: timeout` repeatedly | Long job exceeds `lockDuration` | Add `job.updateProgress(...)` heartbeat in processor; or raise `lockDuration` per queue |
| Job marked `delayed` indefinitely | Worker not running or wrong `SCHEDULER_ROLE` | Check api-worker pod logs; verify `SCHEDULER_ROLE=worker` |
| Bull Board returns 404 | `QUEUE_ADMIN_ENABLED` is not exactly `true` | See "Switch on Bull Board" |
| Bull Board is switched on but returns 400 or 404 | Mount soft-failed; check api logs for "Bull Board not mounted" | Install `@bull-board/*` deps; restart api |
| `audit_job_runs` empty | audit.mirror driver flag not set or worker not running | `kubectl set env deploy api SCHEDULER_AUDIT_MIRROR_DRIVER=bull` |
| Duplicate writes in DB | Both drivers active for same queue | Unset legacy or unset bull flag — never both |
| `mms_job_failures_total` spiking | Specific reason in label tells you: timeout/lock/connection/validation/app | Inspect Bull Board → failed jobs for stack traces |

## Known gaps

- HPA tuning for `api-worker` based on `mms_queue_backlog`: defer to Phase 2 (auto-scale-based-on-Prometheus needs prometheus-adapter installed in K8s).
- OpenTelemetry trace propagation through `Job.data.traceContext`: defer to Phase 2.
- Priority queues (e.g. enterprise-tenant boost for escalation): defer to Phase 2.
