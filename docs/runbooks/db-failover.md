# Runbook: Database Failover

**Severity**: P0 — Production down  
**Owner**: On-call engineer  
**Escalation**: CTO within 15 min if not resolved

---

## Symptoms

- `/readiness` returns 503 with `{ "postgres": "unreachable" }`
- API logs show `ECONNREFUSED` or `connection timeout` on port 5432
- All write endpoints (POST/PATCH/DELETE) begin returning 500

## Pre-requisites

```bash
# Required env vars — confirm before starting
echo $DATABASE_URL         # primary connection string
echo $DATABASE_REPLICA_URL # read replica (if configured)
echo $DO_DB_CLUSTER_ID     # DigitalOcean managed DB cluster ID (if applicable)
```

---

## Steps

### 1. Confirm the outage (2 min)

```bash
# From any API pod / server
psql "$DATABASE_URL" -c "SELECT 1;"

# If managed DB — check DO status
doctl databases get $DO_DB_CLUSTER_ID --format Status
```

If `psql` hangs → network issue. If connection refused → DB process down.

### 2. If DigitalOcean managed DB: initiate failover (5 min)

```bash
doctl databases failover $DO_DB_CLUSTER_ID
# Wait ~3-5 min for standby to become primary
doctl databases get $DO_DB_CLUSTER_ID --format Status,Connection
```

Update `DATABASE_URL` in the app's environment to the new primary host if the hostname changed (DO managed DBs use a floating hostname — usually unchanged).

### 3. If self-managed Postgres: promote replica

```bash
# On the replica server
pg_ctl promote -D /var/lib/postgresql/data
# OR
touch /var/lib/postgresql/data/promote.signal  # Postgres 12+

# Verify
psql -h <replica-ip> -c "SELECT pg_is_in_recovery();"
# Should return: f (false = now primary)
```

Update `DATABASE_URL` in `apps/api/.env.production` and redeploy (or update the env in your hosting panel and restart the API).

### 4. Restart API pods / processes

```bash
# Docker Compose
docker compose restart api

# If using PM2
pm2 restart mms-api

# If Kubernetes
kubectl rollout restart deployment/mms-api -n production
```

### 5. Verify recovery

```bash
curl -s https://<your-domain>/readiness | jq .
# Expected: { "postgres": "ok", "redis": "ok", "kafka": "ok" }

# Smoke test: create a work order
curl -X POST https://<your-domain>/api/v1/work-orders \
  -H "Authorization: Bearer $TEST_JWT" \
  -H "Content-Type: application/json" \
  -d '{"title":"smoke-test","type":"CORRECTIVE","priority":"LOW"}'
```

### 6. Investigate root cause

```bash
# Postgres logs (self-managed)
journalctl -u postgresql -n 100 --no-pager

# DO managed DB — check Insights tab in console for OOM / disk-full events
doctl databases firewalls list $DO_DB_CLUSTER_ID
```

---

## Post-incident

1. File an incident report in `docs/incidents/YYYY-MM-DD-db-failover.md`.
2. Check TimescaleDB `meter_reading` hypertable for chunk integrity:
   ```sql
   SELECT * FROM timescaledb_information.chunks ORDER BY range_start DESC LIMIT 10;
   ```
3. Verify migrations ran on the new primary (`SELECT * FROM migrations ORDER BY id DESC LIMIT 5;`).
4. Add a postmortem action item if total downtime > 10 min.

---

## Prevention

- Enable DO managed DB daily backups + point-in-time recovery.
- Set `max_connections = 200` and use PgBouncer for connection pooling before reaching 100 app instances.
- Keep TimescaleDB data retention policy: `SELECT remove_retention_policy('meter_reading');` / add `add_retention_policy('meter_reading', INTERVAL '2 years');`.
