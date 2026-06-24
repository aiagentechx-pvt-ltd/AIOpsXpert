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
-- Find tenants with records in wrong tenant context
SELECT tenant_id, COUNT(*) FROM work_orders GROUP BY tenant_id ORDER BY COUNT(*) DESC;

-- Check recent audit log for anomalies
SELECT tenant_id, entity_type, entity_id, action, performed_at
FROM audit_log
WHERE performed_at > NOW() - INTERVAL '2 hours'
ORDER BY performed_at DESC
LIMIT 100;
```

### 2. Contain: put affected tenant(s) in read-only mode

There is no built-in read-only mode yet. Temporarily block writes by:

```sql
-- Lock tenant config to signal maintenance
UPDATE tenant_configs SET metadata = jsonb_set(COALESCE(metadata, '{}'), '{maintenance}', 'true')
WHERE tenant_id = '<affected_tenant_id>';
```

Then in the API, add a guard check for `metadata.maintenance = true` → return 503.  
Alternatively, immediately pull the affected tenant's `IAM_JWKS_URL` entry so no new JWTs validate.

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

```sql
-- Were rows ever written with wrong tenantId?
SELECT id, tenant_id, created_at FROM work_orders
WHERE tenant_id = '<victim_tenant_id>'
  AND created_at > '<incident_start_time>';

-- Check if rows also exist in the source tenant
SELECT id FROM work_orders
WHERE tenant_id = '<source_tenant_id>'
  AND id IN (<comma-separated-ids-from-above>);
```

If rows appear in both tenants: a write bug duplicated rows into the wrong tenant. Remove the duplicates from the victim tenant after confirming the source tenant still has them.

### Missing records

```sql
-- Check soft-delete column
SELECT id, deleted_at FROM work_orders
WHERE tenant_id = '<tenant_id>'
  AND deleted_at IS NOT NULL
ORDER BY deleted_at DESC
LIMIT 50;
```

If soft-deleted unexpectedly, restore:
```sql
UPDATE work_orders SET deleted_at = NULL WHERE id IN ('<id1>', '<id2>');
```

### Migration partial run

Check `migrations` table for the stuck migration, then manually apply or roll back:
```bash
npm run migration:revert  # rolls back last migration
```

---

## Repair queries

**Always run in a transaction with ROLLBACK first to confirm the change set:**

```sql
BEGIN;
-- repair query here
SELECT COUNT(*) FROM work_orders WHERE tenant_id = '<affected>';
ROLLBACK;  -- inspect count, then run COMMIT if correct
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
