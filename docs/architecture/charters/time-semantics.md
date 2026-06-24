# Charter — Time Semantics (Sprint 7 Week 0)

- **Status:** Working charter during Sprint 7. Promotes to full ADR (backlog #0022 in [ADR-INDEX](../decisions/ADR-INDEX.md)) only if Sprint 7 reveals non-trivial complexity (multi-region time, partition-by-time, tenant time-travel).
- **Date:** 2026-05-26
- **Anchor ADRs:** [ADR-0001](../decisions/ADR-0001-regulated-process-workflow.md) Decision 10, [ADR-0007](../decisions/ADR-0007-observability-contract.md)

---

## Purpose

Lock how MMS handles time — storage, propagation, ordering, rendering — across every aggregate, audit row, event, and API contract introduced by Sprint 7 and beyond. Prevents the most common pharma-audit-failing pattern: ambiguous timestamps that cannot be reproduced under inspection.

## Locked rules

1. **Storage: all timestamps are `TIMESTAMPTZ` (PostgreSQL) stored as UTC.** No `TIMESTAMP WITHOUT TIME ZONE` on any new column. Existing legacy columns are tolerated only if they are not in a regulated aggregate's audit path; new regulated work uses TIMESTAMPTZ unconditionally.

2. **Authoritative time: `trustedOccurredAt = serverOccurredAt`** (per [ADR-0001](../decisions/ADR-0001-regulated-process-workflow.md) Decision 10). Device clocks (`deviceOccurredAt`) are forensic / drift-detection only — never used for ordering, retention windows, audit replay, or analytics.

3. **Per-aggregate monotonic ordering** by `(trustedOccurredAt, sequence)`. The `sequence` column on every audit row is per-aggregate, durable, never reset, and assigned at commit time.

4. **No global event ordering** — cross-aggregate event observations may interleave arbitrarily. Consumers must not assume Kafka-style total order. Confirmed in [ADR-0001](../decisions/ADR-0001-regulated-process-workflow.md) Decision 5 ordering subsection.

5. **Tenant timezone (`tenant_configs.timezone`) is rendering only.** Used to format timestamps for UI display and report headers. Never used for storage, sorting, retention windows, or business decisions.

6. **API contracts use ISO 8601 with offset.** Always. No naïve timestamps in any JSON payload. Example: `2026-05-26T10:00:00.000Z` or `2026-05-26T15:30:00.000+05:30`. The server emits UTC by default; the client renders in tenant time.

7. **Clock skew warning threshold** defaults to 5 minutes (`tenant_configs.clockSkewWarningMs`). Tenant-configurable. When `|serverOccurredAt − deviceOccurredAt| > threshold` on a signed record, the audit row carries `clockSkewMs: int` and emits a `ClockSkewWarning` audit event for QA review.

8. **Shift boundaries** are configured per tenant in `shift_definitions` (`id`, `tenantId`, `name`, `startHourLocal`, `endHourLocal`, `dayType`). Business engines accept a `shiftId` as input — they never derive shift from a UTC timestamp.

9. **Server clock is auditable.** A daily `ServerClockProbe` audit row captures the host's NTP source and last sync time, retrievable for any audit window.

## Three timestamp fields on every audit row and event

```ts
deviceOccurredAt: Date | null   // operator device clock at action time (forensic; nullable for server-originated events)
serverOccurredAt: Date          // server clock when committed (legal record time)
trustedOccurredAt: Date         // equals serverOccurredAt by definition
```

When `serverOccurredAt - deviceOccurredAt > clockSkewWarningMs`, also persist:

```ts
clockSkewMs: number             // signed millisecond delta; positive = device behind server
```

## Anti-patterns (forbidden in Sprint 7 code)

- `TIMESTAMP WITHOUT TIME ZONE` on any new column.
- Using `deviceOccurredAt` for ordering, retention, replay, analytics, or any business decision.
- Computing "today" from server local time. Use `trustedOccurredAt` + tenant timezone for rendering only.
- Casting timestamps to strings for storage.
- Storing time as Unix epoch in `INTEGER` / `BIGINT` (use `TIMESTAMPTZ`).
- Comparing timestamps across tenants without explicit timezone reasoning.

## Promotion criteria

Promote to full ADR (#0022 in backlog) if Sprint 7 reveals genuinely non-trivial decisions — multi-region deployment time policies, time-partitioned tables, tenant time-travel for backfills, cross-region clock skew between writers. Otherwise this charter is the binding doc and survives indefinitely.

---

*Charter author: Founder + PM. Sprint 7 binding scope.*
