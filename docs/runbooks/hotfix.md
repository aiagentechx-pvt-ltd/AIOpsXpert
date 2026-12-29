# Runbook: Hotfix Deployment

**Severity**: Any production bug requiring a fix faster than the normal sprint cycle  
**Owner**: Engineer who found the bug + on-call reviewer  
**Escalation**: If hotfix itself causes a regression, revert immediately (Step 7)

---

## When to use this runbook

- A crash affects > 5% of API requests or blocks a pilot customer workflow.
- A security vulnerability (auth bypass, data leak) is confirmed in production.
- Data corruption is actively happening and must be stopped now.

For cosmetic bugs or minor UX issues, use the normal PR → staging → deploy flow.

---

## Prerequisite checklist

- [ ] Bug is confirmed reproducible in production (not just staging).
- [ ] Root cause is understood (not guessed).
- [ ] Fix is ≤ 50 lines of code. If larger, escalate to CTO — consider the capability kill-switch below instead.
- [ ] At least one other engineer has reviewed the fix (async OK, no waiting for sync review).

---

## Steps

### 1. Create a hotfix branch from production commit

```bash
# Find the current production commit
git log --oneline -5

# Branch from it (not from main, which may have unreleased changes)
git checkout -b hotfix/<short-description> <production-commit-sha>
```

### 2. Apply the fix

- Make the minimum change needed. No refactoring, no cleanup.
- If the fix touches a TypeORM entity or schema: write an additive migration by hand.
  Never generate one from the schema diff (see `libs/database/src/migrations/README.md`).
  ```bash
  npm run migration:create -- libs/database/src/migrations/Hotfix<Description>
  ```

### 3. Run targeted tests

```bash
# Run only the test file(s) related to the change
npx jest --testPathPattern="<module-name>" --runInBand

# If the bug was a missing tenantId guard:
npx jest --testPathPattern="tenant-isolation"
```

If tests fail: **fix the tests or fix the fix — do not skip tests**.

### 4. Push and open a PR targeting `main`

```bash
git push origin hotfix/<short-description>
gh pr create --title "hotfix: <description>" --base main \
  --body "## Problem\n<one line>\n## Fix\n<one line>\n## Test\n<what was run>"
```

Merge only after reviewer approval. If the reviewer is unavailable for > 30 min and the issue is P0, the on-call engineer may self-merge with a comment explaining the emergency.

### 5. Deploy to staging first

```bash
# Trigger staging deploy (CI auto-deploys main → staging)
# Or manually:
git checkout staging && git merge hotfix/<short-description> && git push
```

Run the smoke suite:
```bash
curl -s https://staging.<domain>/readiness | jq .
curl -s https://staging.<domain>/api/v1/work-orders \
  -H "Authorization: Bearer $STAGING_JWT" | jq '.success'
```

### 6. Deploy to production

```bash
# If using CI/CD with manual promotion gate:
gh workflow run deploy.yml --ref main

# If direct SSH deploy:
ssh deploy@<prod-server> "cd /opt/mms && git pull && npm run migration:run && pm2 restart mms-api"
```

Watch logs for 5 min after deploy:
```bash
docker compose logs -f api | grep -E "(ERROR|WARN|startup)"
```

### 7. Revert if the hotfix causes a regression

```bash
# Revert the merge commit on main
git revert <hotfix-merge-commit-sha> --no-edit
git push origin main

# Redeploy the reverted main immediately
gh workflow run deploy.yml --ref main
```

Do not attempt to fix the fix in production. Revert, stabilise, then fix properly.

### 8. Backport to active feature branches

```bash
# Cherry-pick the fix onto any open feature branches that diverged before the hotfix
git checkout feature/<branch>
git cherry-pick <hotfix-commit-sha>
```

---

## Post-hotfix

1. Within 24 h: write a postmortem in `docs/incidents/YYYY-MM-DD-<description>.md`.
2. Add a regression test so this exact bug cannot recur.
3. Review whether the CI suite (unit + integration) should have caught this.
4. If the fix touched auth, billing, or tenant isolation: notify CTO and log in the security audit trail.

---

## Capability kill-switch (alternative to hotfix)

If the buggy code is behind a route with `@RequiresCapability`, switch that capability off without a deploy. This lists the controllers and their capabilities. In the SQL, use the value from `libs/domain/src/capabilities.ts`, for example `oee` for `CAPABILITY.OEE`:

```bash
grep -rn "@RequiresCapability(CAPABILITY" apps/api/src --include=*.controller.ts
```

Look at the tenant's capabilities first, and note the `id`:

```sql
SELECT id, capabilities FROM tenant_config WHERE tenant_id = '<tenant_id>' AND is_deleted = false;
```

Then take the capability out. Run this with `ROLLBACK` first, and with `COMMIT` when the last `SELECT` shows what you want. Repeat it for each affected tenant:

```sql
BEGIN;
UPDATE tenant_config SET capabilities = capabilities - '<capability>'
WHERE tenant_id = '<tenant_id>' AND id = '<tenant_config_id>';
SELECT id, capabilities FROM tenant_config WHERE tenant_id = '<tenant_id>' AND is_deleted = false;
ROLLBACK;
```

The API answers 404 on those routes from the next request. The menu entry stays, so tell the customer that the page will not load. Scheduled jobs do not check capabilities and keep running.

After the fix is live, put the capability back. Again, run this with `ROLLBACK` first and then with `COMMIT`:

```sql
BEGIN;
SELECT id, capabilities FROM tenant_config WHERE tenant_id = '<tenant_id>' AND is_deleted = false;
UPDATE tenant_config SET capabilities = capabilities || '["<capability>"]'
WHERE tenant_id = '<tenant_id>' AND id = '<tenant_config_id>' AND NOT capabilities ? '<capability>';
SELECT id, capabilities FROM tenant_config WHERE tenant_id = '<tenant_id>' AND is_deleted = false;
ROLLBACK;
```

Use this as a first-response for non-security bugs while the proper fix is prepared.
