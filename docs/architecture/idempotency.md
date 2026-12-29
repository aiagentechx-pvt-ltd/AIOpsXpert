# Idempotency Architecture

Owner: Platform. Last updated: 2026-05-20.

## Why this doc exists

Retries make duplicate execution inevitable. BullMQ's `jobId` dedupes the **enqueue** side; the handler must also be idempotent on the **execute** side. Without this contract, every retry doubles a counter, sends a duplicate email, or creates a phantom work-order.

Every new scheduler processor MUST declare its four idempotency contracts in JSDoc on the `runOnce()` method. Code review checklist enforces this.

## The four contracts

### 1. Business uniqueness key

A stable identifier the job derives from its inputs — NOT from `Date.now()`. Two runs against the same scope must produce the same key.

Good: `(tenantId, calibrationScheduleId, slotIso)` → `tenant_a/sched_99/2026-05-20T00:00:00Z`

Bad: `${tenantId}-${Date.now()}` (different every retry)

### 2. Transactional guard

DB-level enforcement of the key. Either a `UNIQUE` constraint + `INSERT ... ON CONFLICT DO NOTHING` (for create-once semantics) or `DO UPDATE` (for upsert semantics).

The guard is the **last line of defence**; it stops duplicates even if the application-level dedupe leaks.

Example (PM auto-generate):
```sql
ALTER TABLE work_order ADD CONSTRAINT uq_wo_source
  UNIQUE (tenant_id, source_schedule_id, slot_iso);
```

Then the handler does:
```typescript
await repo.createQueryBuilder()
  .insert().into(WorkOrder).values(row).orIgnore().execute();
```

### 3. Semantic dedupe

A soft check in the handler before side-effects with consequences outside the DB — email, SMS, webhook, external API call.

Example: "already-sent" markers prevent re-emailing for the same SLA breach within 24 h.

```typescript
const recent = await notifications.findRecent(tenantId, taskId, '24h');
if (recent.some((n) => n.type === 'sla-breach')) return;
await emailService.send(...);
await notifications.record({ tenantId, taskId, type: 'sla-breach' });
```

### 4. Replay tolerance

Running the same job twice produces the **same end-state** — no counters, no append-only side-effects unless they themselves are deduped.

Counter-example to avoid:
```typescript
await db.query('UPDATE asset SET maintenance_count = maintenance_count + 1 WHERE id=$1', [id]);
```
A retry doubles the count.

Replay-safe:
```typescript
// Recompute from source of truth instead of incrementing
const count = await db.query('SELECT COUNT(*) FROM work_order WHERE asset_id=$1 AND type=$2', [id, 'PM']);
await db.query('UPDATE asset SET maintenance_count=$2 WHERE id=$1', [id, count]);
```

## Contracts for each existing job

| Job | Uniqueness Key | Transactional Guard | Semantic Dedupe | Replay Tolerance |
|---|---|---|---|---|
| `escalation.evaluate` | `(tenantId, taskId, slot5min)` | None — re-evaluation idempotent by design | TaskEscalated event already deduped downstream | Safe — read-only over open tasks |
| `pm.generate` | `(tenantId, scheduleId, due time in UTC, to the minute)` | `uq_wo_source` on `work_order` | N/A (no external sends) | Orchestrator's `recoverMissedExecutions` is replay-safe |
| `calibration.generate-wo` | `(tenantId, calibrationScheduleId, slotIso)` | `last_work_order_due_date` on `calibration_schedule`: a due date that has a work order is skipped (#416). It is stored after the work order is created, so a stop or an error between the two gives one more | N/A | Asset status update is idempotent (set, not increment) |
| `oee.daily-rollup` | `(assetId, oeeDate)` | **TODO** — add `UNIQUE(asset_id, oee_date)` on `oee_records` | N/A | Recomputed from production_run + downtime — replay-safe |
| `predictive.daily-risk` | `(tenantId, assetId, ymd)` | Risk repo `upsert` keys on `(tenantId, assetId)` | **TODO**: high-risk event publish is currently re-publishes on retry — add `already-published-today` check | Probabilities recomputed from sensor data — replay-safe |
| `asset-health.daily` | `(tenantId, assetId, ymd)`, in UTC | None in the database: two runs at the same moment can each store a score. The job id allows one job per tenant and day | N/A (no external sends) | A repeat skips assets that have a score of that day — replay-safe |
| `admin.health-score` | `(tenantId, ymd)` | **TODO** — add `UNIQUE(tenant_id, calculated_at::date)` on `tenant_health` | N/A | Recomputed from raw metrics — replay-safe |
| `fx.sync` | `(date, baseCurrency)` | **TODO** when the integration lights up — add `UNIQUE(effective_date, base_code, target_code)` on `exchange_rates` | N/A | Latest snapshot overwrites prior — replay-safe |
| `audit.mirror` | `(queue, jobId)` | `uq_audit_job_runs_job_id` already exists (see migration `1717400000000`) | N/A | `INSERT ... ON CONFLICT DO NOTHING` makes re-runs no-ops |

## Code-review checklist

When merging a new processor or scheduled job, the reviewer MUST verify:

- [ ] `runOnce()` JSDoc declares all four contracts.
- [ ] Business uniqueness key is derivable from inputs only (no `Date.now()`).
- [ ] DB has the unique constraint or upsert clause.
- [ ] External calls (email/SMS/webhook) have a semantic dedupe check.
- [ ] Counters and append-only side-effects use idempotent patterns.
- [ ] Tests cover at least one "run the same job twice" assertion.

## Anti-patterns to avoid

- **Time-based keys**: `${Date.now()}` rotates every retry → infinite dedupe failure.
- **Application-only dedupe**: a singleton in-memory map that survives "as long as the worker doesn't crash." Worker pods crash. Use the DB.
- **Increment-only writes**: `count = count + 1` doubles on retry. Recompute or use idempotent operations.
- **Publish-without-marker**: emitting a domain event without a "did we already?" check makes downstream consumers re-fire too.
