# Runbook: Tenant Data Corruption

**Severity**: P0 (data loss or cross-tenant leak) / P1 (corrupted but contained)  
**Owner**: On-call engineer + CTO  
**Escalation**: Immediate for P0. Legal/DPO notification within 72h if personal data involved.

---

## Symptoms

- Customer reports seeing another tenant's data (cross-tenant leak).
- Records missing, duplicated, or showing wrong `tenantId`.
- Audit log has entries with mismatched `tenantId`.
- A deployment / migration ran on partial rows.

---

## Immediate triage (10 min)

### 1. Identify the affected tenant(s)

```sql
-- Work orders per tenant: look for a count that does not fit the customer
SELECT tenant_id, COUNT(*) FROM work_order GROUP BY tenant_id ORDER BY COUNT(*) DESC;

-- Check recent audit log for anomalies
SELECT tenant_id, entity_type, entity_id, action, "timestamp"
FROM audit_log
WHERE "timestamp" > NOW() - INTERVAL '2 hours'
ORDER BY "timestamp" DESC
LIMIT 100;
```

### 2. Contain: stop the writes

Stop the API and its worker. This is an outage for every tenant, so do it for a cross-tenant leak, or while wrong data is still being written:

```bash
# Docker Compose without docker-compose.scheduler.yml
docker compose stop api

# Docker Compose with docker-compose.scheduler.yml
docker compose -f docker-compose.yml -f docker-compose.scheduler.yml stop api api-worker

# If using PM2
pm2 stop mms-api

# If Kubernetes: write down the replica counts first, and check that both are 0 afterwards
kubectl get deployment api api-worker -n production
kubectl scale deployment/api deployment/api-worker --replicas=0 -n production
kubectl get deployment api api-worker -n production
```

Only after the cause is fixed and the repair is checked, start them again. `--build` includes a fix in the code:

```bash
# Docker Compose without docker-compose.scheduler.yml
docker compose up -d --build api

# Docker Compose with docker-compose.scheduler.yml
docker compose -f docker-compose.yml -f docker-compose.scheduler.yml up -d --build api api-worker

# If using PM2
pm2 start mms-api

# If Kubernetes: use the counts you wrote down
kubectl scale deployment/api --replicas=<api_count> -n production
kubectl scale deployment/api-worker --replicas=<worker_count> -n production
```

### 3. Take a point-in-time snapshot

```bash
# DigitalOcean managed DB — create a manual backup
doctl databases backups create $DO_DB_CLUSTER_ID

# OR pg_dump
pg_dump "$DATABASE_URL" --schema=public -Fc -f /tmp/mms-$(date +%Y%m%d-%H%M).dump
```

Do this **before** any repair queries.

---

## Diagnosis

### Cross-tenant data leak

`<receiving_tenant_id>` is the tenant that got the other tenant's rows.

```sql
-- Work orders the tenant got since the incident started
SELECT id, tenant_id, created_at FROM work_order
WHERE tenant_id = '<receiving_tenant_id>'
  AND created_at > '<incident_start_time>';

-- Work orders of the tenant whose site belongs to another tenant
SELECT w.id, w.title, w.created_at, w.created_by, s.tenant_id AS site_tenant_id
FROM work_order w JOIN site s ON s.id::text = w.site_id
WHERE w.tenant_id = '<receiving_tenant_id>' AND s.tenant_id <> w.tenant_id;
```

In each row of the second result, the tenant and the site do not match. Find out which of the two is wrong before you repair anything: check `created_by`, the audit log, and the work orders of the tenant in `site_tenant_id`. The row may be the only copy.

### Missing records

```sql
-- Check soft-delete column
SELECT id, deleted_at FROM work_order
WHERE tenant_id = '<tenant_id>'
  AND deleted_at IS NOT NULL
ORDER BY deleted_at DESC
LIMIT 50;
```

If soft-deleted unexpectedly, restore. Run this with `ROLLBACK` first, and with `COMMIT` when the last `SELECT` shows only the rows you want back:
```sql
BEGIN;
SELECT id, title, deleted_at, is_deleted FROM work_order
WHERE tenant_id = '<tenant_id>' AND id IN ('<id1>', '<id2>');
UPDATE work_order SET deleted_at = NULL, is_deleted = false
WHERE tenant_id = '<tenant_id>' AND id IN ('<id1>', '<id2>');
SELECT id, title, deleted_at, is_deleted FROM work_order
WHERE tenant_id = '<tenant_id>' AND id IN ('<id1>', '<id2>');
ROLLBACK;
```

### Migration partial run

Check `migrations` table for the stuck migration, then manually apply or roll back:
```bash
npm run migration:revert  # rolls back last migration
```

---

## Repair queries

**Always run in a transaction with `ROLLBACK` first to confirm the change set.** Use the same `WHERE`, with the tenant and the ids, in all three statements, and show the columns you repair:

```sql
BEGIN;
SELECT id, title, status FROM work_order
WHERE tenant_id = '<affected_tenant_id>' AND id IN ('<id1>', '<id2>');
-- repair query here
SELECT id, title, status FROM work_order
WHERE tenant_id = '<affected_tenant_id>' AND id IN ('<id1>', '<id2>');
ROLLBACK;  -- run it again with COMMIT if the rows are right and UPDATE reports as many rows as there are ids
```

---

## Notification

1. **Internal**: Immediately notify CTO and the affected customer's account contact.
2. **If personal data (names, phone numbers, GSTIN) was exposed**: Notify the Data Protection Officer. Under DPDP Act (India) and GDPR, breach notification to regulator is required within 72 hours.
3. **External**: Send a factual, calm summary to the affected tenant. Do not speculate on root cause.

---

## Post-incident

1. Write a full postmortem in `docs/incidents/YYYY-MM-DD-tenant-corruption.md`.
2. Add or tighten the tenant-isolation integration test suite (`tests/tenant-isolation/`) to cover the gap that allowed this.
3. Review whether all repository methods enforce `WHERE tenant_id = $tenantId` — confirm via the `depcruise` + SQL audit grep:
   ```bash
   grep -rn "AppDataSource.getRepository" libs/database/src/repositories/ | grep -v "tenantId"
   ```
4. If cross-tenant leak confirmed: rotate all tenant JWTs (invalidate sessions) for the affected tenants.
