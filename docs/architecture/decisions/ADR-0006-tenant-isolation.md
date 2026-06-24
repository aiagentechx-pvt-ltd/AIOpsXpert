# ADR-0006 — Tenant Isolation via JWT-Resolved `tenantId`

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision)
- **Scope:** Every database query, event publish, blob storage operation, cache key, and audit row
- **Related:** [SECURITY.md](../../../SECURITY.md), [AGENTS.md](../../../AGENTS.md), [ADR-0001](ADR-0001-regulated-process-workflow.md) Principle D, [ADR-0004](ADR-0004-iam-boundary.md)

---

## Context

MMS is a multi-tenant SaaS handling pharma, manufacturing, and regulated industry data. A single cross-tenant leak is a regulatory incident (SOC 2 CC6.1, ISO 27001 A.9.4.1) and potentially a customer-terminating event. The most common cause of tenant leakage in similar products is a repository method that forgets to filter by tenant, or trusts a tenantId supplied in the request body.

A second common failure mode is "admin / ops tooling needs cross-tenant access" — granting that access without auditing turns the admin tier into a quiet leak vector.

## Decision

### `tenantId` is JWT-resolved, never client-supplied

The `tenantId` for every authenticated request comes **exclusively** from the validated JWT claim. Reading `tenantId` from request body, URL parameter, query string, or any HTTP header (including custom headers) is forbidden in production code. The `TenantContext` middleware extracts the claim and attaches it to the request; controllers read it from there.

### Every repository method filters by `tenantId`

Repository interface methods take `tenantId: string` as the first parameter (see [ADR-0003](ADR-0003-repository-pattern.md)). Implementations apply this filter on every query, every join, and every aggregate. A repository method that does not accept `tenantId` is a defect, not a feature.

### Tenant filtering at every layer

- **Database (PostgreSQL):** every table has a `tenant_id` column with an index. Composite primary keys or unique constraints include `tenant_id`. (Row-Level Security policies — see "Future work" below.)
- **Event bus:** topics are either tenant-scoped (`mms.tenant.<tenantId>.work-order.created`) or carry `tenantId` in the envelope; subscribers must filter.
- **Cache (Redis):** every key has a tenant prefix (`tenant:<tenantId>:...`). Cross-tenant cache reads cannot happen by accident.
- **Blob storage (S3 / GCS):** every blob path begins with `tenants/<tenantId>/`. The storage adapter rejects reads where the requesting principal's `tenantId` does not match the path.
- **Logs:** every log line carries `tenantId` (see [ADR-0007](ADR-0007-observability-contract.md)).
- **Audit ledger:** every row carries `tenantId`.

### Cross-tenant queries are forbidden in application services

Application services and business engines must never execute a query that spans tenants. If a use case appears to require it, the use case is wrong (it should be a per-tenant batch run) or it belongs in **admin / ops tooling**, which has separate rules:

### Admin / ops cross-tenant access

A small set of admin tooling (platform support, billing reconciliation, cross-tenant analytics) legitimately needs cross-tenant queries. This access:

- Lives in a separate `apps/admin-api` (or a clearly partitioned set of admin controllers).
- Requires a distinct IAM role (`PLATFORM_ADMIN`) that is not granted to tenant users.
- **Every cross-tenant query writes an audit row** capturing principal, query summary, tenants touched, and reason.
- Outputs are aggregate by default (never raw cross-tenant rows in a UI).
- Read-only by default; write paths require dual-sign approval.

### Tenant identity comes from IAM

Per [ADR-0004](ADR-0004-iam-boundary.md), the tenant is created and managed by IAM. MMS treats the IAM `tenant_id` as opaque — never parses it, never assigns meaning to its format. New tenants appear in MMS when their first JWT is presented; MMS lazily provisions tenant-scoped configuration on first contact.

## Alternatives considered

- **Schema-per-tenant.** Strong isolation, painful operations (N schemas to migrate, N to monitor). Rejected for current scale.
- **Database-per-tenant.** Same trade-offs amplified. Considered for top enterprise customers as a future option; not the default.
- **Row-Level Security (RLS) only.** PostgreSQL RLS is a good defence-in-depth but cannot be the only enforcement — application bugs that disable RLS (e.g., for migrations) would expose data. We use RLS as defence-in-depth on top of application-layer filtering, not as a replacement.
- **Client-supplied tenantId trusted because the client is "ours".** A single XSS or compromised token then becomes a cross-tenant breach. Rejected.

## Consequences

**Positive**
- The type system refuses queries that forget to filter by tenant (every repo method takes `tenantId`).
- A reviewer can spot a tenant-isolation violation in any single PR by checking that `tenantId` appears in every query.
- Migration to schema-per-tenant or database-per-tenant later is mechanical — the filter parameter already exists.
- Defence-in-depth: even if application code has a bug, blob storage and audit ledger isolation still hold.

**Negative / Costs**
- Every query carries the `tenant_id` filter cost. Mitigated by the composite indexes that exist on every table.
- Admin / ops tooling needs extra care and a separate audit path.
- Devs must remember the rule. Mitigation: the type system enforces it for repo methods; AGENTS.md restates it.

## Future work

- **PostgreSQL Row-Level Security policies** on every table as defence-in-depth. Sprint candidate post-pilot — adds DB-layer enforcement on top of application-layer filtering.
- **Tenant-scoped connection pools** for top enterprise customers (one pool per tenant), enabling per-tenant throttling and "noisy-neighbour" protection.
- **Tenant data export and deletion APIs** for GDPR / DPDPA compliance (planned month 8 per [project-compliance-commitments]).

## Enforcement

- ESLint rule (planned): forbid `request.body.tenantId`, `request.params.tenantId`, `request.query.tenantId` reads outside the `TenantContext` middleware.
- Code review: every new repository method takes `tenantId` as first parameter; every event publish includes `tenantId`; every cache key includes the tenant prefix.
- Penetration testing (SOC 2 month 7): explicit cross-tenant attack scenarios on every endpoint.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised tenant-isolation strategy as ADR. |
