# Offline-Sync Runbook

Owner: Mobile / Platform. Last updated: 2026-05-19.

## What this covers

The mobile client's offline pipeline: photo upload queue, mutation queue, conflict resolution, background sync. Covers what to monitor, how the JS half works today, and what's left to do on the native side once the RN shell is ejected.

> **Paths below prefixed `apps/mobile/` now live in the separate
> [aiopsxpert-mobile](https://github.com/aiagentechx-pvt-ltd/aiopsxpert-mobile) repository, at the
> repo root** — e.g. `apps/mobile/src/offline/sync-engine/` is `src/offline/sync-engine/` there.
> Server-side paths (`apps/api/...`) still refer to this repo.

## Pieces

```
┌──────────────────┐   presigned PUT   ┌──────────────┐
│  upload-queue.ts │──────────────────▶│      S3      │
└────────┬─────────┘                    └──────────────┘
         │ s3Key
         ▼
┌──────────────────┐   X-Idempotency   ┌──────────────┐
│  sync-engine.ts  │──────────────────▶│  /api/v1/... │
└────────┬─────────┘                    └──────────────┘
         │ 409 → 'conflict'
         ▼
┌────────────────────────────┐
│ ConflictResolutionScreen   │ → POST /sync/conflicts/:id/resolve
└────────────────────────────┘                       │
                                                     ▼
                                          ┌──────────────────────┐
                                          │ conflict_resolution_ │
                                          │ log (append-only)    │
                                          └──────────────────────┘
```

## Attachment-first upload flow

1. Field tech adds a photo → `enqueueUpload(localUri, mimeType, scope)` returns a placeholder ID (`upload_<uuid>`).
2. The dependent mutation (e.g. `work_order_create`) goes into the offline queue carrying the placeholder ID in its payload.
3. On network reconnect, `processPendingUploads(presign, put)` walks the upload queue:
   - calls `POST /uploads/presigned-url` → S3 presigned URL + tenant-scoped key
   - `PUT`s the local file to S3
   - on success, stamps the upload row with `s3Key`
4. The sync engine looks up the placeholder's s3Key before sending the mutation. If the upload hasn't completed yet, the mutation stays pending (no retry consumed).
5. Mutation retries never re-upload — the s3Key is stable once stamped.

## Conflict resolution

When a mutation returns 409, the sync engine stores the server-canonical state on the offline event and moves it to status `conflict`. The user opens the conflict screen, sees a 3-way diff (server / your change / force), and picks:

- **Accept server** — the local change is moved to DLQ (visible but no longer attempted).
- **Keep mine** — the event is re-tried on the next sync pass.
- **Force overwrite** — requires a written reason; recorded in `conflict_resolution_log`.

Every decision posts to `POST /sync/conflicts/:id/resolve`. The server rejects force without a reason via `BadRequestException` (400). The stored decision names the signed-in user from the token; a request without a signed-in user gets a 401 and nothing is stored.

## Background sync

**Status today:** `registerBackgroundSync()` is a no-op. The `apps/mobile/android/` and `apps/mobile/ios/` directories don't exist yet — the RN shell has not been ejected. JS-side processing runs whenever the app is foregrounded or NetInfo reports a reconnect, which covers the pilot scope (techs check the app between rounds).

### Production wiring (do when RN is ejected)

#### Android — WorkManager

`apps/mobile/android/app/src/main/java/com/aiagentechx/mms/BackgroundSyncWorker.kt`:

```kotlin
class BackgroundSyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        // Hard ceiling: WorkManager budget is ~10 min; we aim for <30s.
        return try {
            withTimeout(28_000) {
                BackgroundSyncBridge.invokeJs(applicationContext)
            }
            Result.success()
        } catch (e: TimeoutCancellationException) {
            Result.retry()
        }
    }
}
```

Schedule with `PeriodicWorkRequestBuilder` at 30-minute cadence, constraint `NetworkType.CONNECTED`.

#### iOS — BGAppRefreshTask

`apps/mobile/ios/MMS/BackgroundSync.swift`:

```swift
BGTaskScheduler.shared.register(forTaskWithIdentifier: "com.aiagentechx.sync", using: nil) { task in
    let bg = task as! BGAppRefreshTask
    bg.expirationHandler = { /* mark expired */ }
    BackgroundSyncBridge.invokeJs { success in
        bg.setTaskCompleted(success: success)
    }
}
```

Submit a new request after each invocation with `earliestBeginDate` 30 min in the future.

#### JS bridge

`apps/mobile/src/offline/background-sync.ts` already exposes `registerBackgroundSync()`. When the native modules exist, point its body at `NativeModules.BackgroundSyncModule.register({ minIntervalSeconds })` and add a JS-side handler that re-uses `processPendingUploads` + the sync-engine entry point.

## Observability

Metrics to wire on the API side (already named in `observability.md`):

- `mms_queue_backlog{queue="mobile_upload"}` — count of `pending`+`uploading` rows aggregated from a periodic mobile beacon, OR proxied via the rate of `/uploads/presigned-url` calls.
- `mms_dropped_messages_total{reason="conflict_force_no_reason"}` — bumps when a force resolve is rejected for missing reason.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Uploads stuck in `pending` despite reconnect | `processPendingUploads` not being invoked | Confirm a foreground app event is firing it; check NetInfo listener wiring. |
| Repeated 409s for the same event | Optimistic-locking version mismatch between client and server | Open ConflictResolutionScreen and pick a side; force only with reason. |
| `/uploads/presigned-url` returns 403 on PUT | S3 bucket policy missing IAM permissions for the role | Check `UPLOADS_BUCKET` env + IAM role attached to the API node. |
| Mobile shows red dot indefinitely | Conflict count > 0 | Tech must resolve via ConflictResolutionScreen. |

## Known gaps

- Native WorkManager / BGTaskScheduler wiring (above).
- The conflict-resolve endpoint records the decision but does NOT re-apply the chosen state to the entity — the client triggers a follow-up sync that retries the mutation. A future iteration can short-circuit by accepting the canonical state inline.
- Upload-queue metrics aren't yet pushed from the device (would need a thin beacon endpoint).
