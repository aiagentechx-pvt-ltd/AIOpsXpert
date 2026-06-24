# Operations Runbooks

Quick-reference guides for on-call engineers. Each runbook follows: Symptoms → Steps → Post-incident.

| Runbook | Severity | When to use |
|---|---|---|
| [db-failover.md](db-failover.md) | P0 | Postgres unreachable / `/readiness` 503 |
| [event-bus-lag.md](event-bus-lag.md) | P1 | Notifications stalled / PM triggers not firing |
| [connector-failure.md](connector-failure.md) | P1–P2 | WhatsApp / Tally / Modbus / Razorpay down |
| [tenant-data-corruption.md](tenant-data-corruption.md) | P0–P1 | Data missing, duplicated, or cross-tenant leak |
| [hotfix.md](hotfix.md) | Any | Emergency deploy bypassing normal sprint cycle |

## Severity definitions

| Level | Response time | Meaning |
|---|---|---|
| P0 | Immediate | Production fully down or data breach confirmed |
| P1 | 30 min | Core feature broken for ≥ 1 paying customer |
| P2 | 4 hours | Degraded feature, workaround exists |
| P3 | Next sprint | Minor bug, no customer impact |

## On-call contacts

Update this table when the team grows.

| Role | Contact |
|---|---|
| Primary on-call | Add engineer name + phone |
| CTO escalation | krishrebats@gmail.com |
| DB admin | (shared responsibility until team > 3) |
