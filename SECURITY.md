# 🔐 AIOpsXpert Security Specification

---

## Overview

AIOpsXpert operates in **regulated industries** (pharma/manufacturing) where security is not optional — it is a compliance requirement under GMP, GAMP 5, and 21 CFR Part 11. This document defines every security boundary in the system.

---

# 🔑 Authentication

---

> **⚠️ IMPORTANT:** User management, tenant provisioning, role assignment, and credential management are handled by a **centralized IAM system** (separate product). AIOpsXpert does **not** implement its own login, registration, or user CRUD endpoints. AIOpsXpert acts as an **IAM client** that:
> 1. Validates JWT tokens issued by the IAM system
> 2. Extracts `userId`, `tenantId`, `role`, and `permissions` from the JWT payload
> 3. Builds an `AuthenticatedPrincipal` using `libs/auth` for authorization checks
>
> The sections below describe how AIOpsXpert **consumes** tokens from the IAM system, not how it issues them.

## JWT Token Consumption

```text
1. User authenticates via centralized IAM system
2. IAM issues JWT (access_token + refresh_token)
3. Client sends access_token to AIOpsXpert API in Authorization header
4. AIOpsXpert validates JWT signature using IAM's public key
5. AIOpsXpert extracts claims and builds AuthenticatedPrincipal
6. Token refresh is handled by the client directly with IAM
```

### Expected JWT Payload Structure (from IAM)

```json
{
  "sub": "user_mechanic_1",
  "tenantId": "tenant_demo",
  "role": "mechanic",
  "permissions": ["asset:read", "work-order:read", "task:execute", "dashboard:read"],
  "iat": 1714550400,
  "exp": 1714551300
}
```

### AIOpsXpert Token Validation Configuration

| Parameter | Value | Notes |
|---|---|---|
| Algorithm | RS256 | Must match IAM signing algorithm |
| Public Key Source | IAM JWKS endpoint or env var | `IAM_JWKS_URL` or `IAM_PUBLIC_KEY` |
| Issuer Validation | Required | Must match IAM issuer claim |
| Audience Validation | Required | Must match `aiopsxpert` |

---

## SAML 2.0 SSO (Enterprise)

SAML authentication is handled entirely by the centralized IAM system. AIOpsXpert receives the resulting JWT after IAM completes the SAML flow. No SAML handling is needed within AIOpsXpert.

---

# 🛡️ Authorization (RBAC)

---

## Role-Permission Matrix

| Permission | Admin | Supervisor | Mechanic | Electrician |
|---|---|---|---|---|
| `asset:read` | ✅ | ✅ | ✅ | ✅ |
| `asset:create` | ✅ | ✅ | ❌ | ❌ |
| `asset:update` | ✅ | ✅ | ❌ | ❌ |
| `work-order:read` | ✅ | ✅ | ✅ | ✅ |
| `work-order:create` | ✅ | ✅ | ❌ | ❌ |
| `work-order:update` | ✅ | ✅ | ❌ | ❌ |
| `task:assign` | ✅ | ✅ | ❌ | ❌ |
| `task:execute` | ✅ | ❌ | ✅ | ✅ |
| `audit:read` | ✅ | ✅ | ❌ | ❌ |
| `integration:manage` | ✅ | ❌ | ❌ | ❌ |
| `dashboard:read` | ✅ | ✅ | ✅ | ✅ |
| `user:manage` | ✅ | ❌ | ❌ | ❌ |
| `tenant:configure` | ✅ | ❌ | ❌ | ❌ |
| `settings:manage` | ✅ | ❌ | ❌ | ❌ |
| `line-clearance:sign` | ✅ | ✅ | ❌ | ❌ |
| `invoice:approve` | ✅ | ✅ | ❌ | ❌ |
| `breakdown-control-center:read` | ✅ | ✅ | ❌ | ❌ |

Plant managers also get `breakdown-control-center:read`; the matrix has no column for that role.

## Authorization Enforcement

```text
1. NestJS Guard extracts JWT and builds AuthenticatedPrincipal
2. Guard checks required permission against principal.permissions
3. Guard verifies request tenantId matches JWT tenantId
4. If mismatch → 403 Forbidden
```

### Implementation Rule

Authorization guards are **delivery/adapter layer only**. The `can()` function from `libs/auth` is a pure function. NestJS guards wrap it. The guard must never leak into business libraries.

---

# 🏢 Tenant Isolation

---

## Database-Level Isolation

**Every table includes a `tenant_id` column.**

### Query-Level Enforcement Rules

1. **Every repository query MUST filter by `tenantId`** — no exceptions
2. **The `tenantId` comes from the authenticated JWT**, never from the request body
3. Repository interfaces must accept `tenantId` as a parameter on every method
4. Cross-tenant queries are **forbidden** except in admin/ops tooling with explicit audit logging

### Example Repository Method

```typescript
// ✅ Correct — tenantId is always part of the query
async findActiveWorkOrders(tenantId: string): Promise<WorkOrder[]>;

// ❌ Wrong — no tenant filtering
async findActiveWorkOrders(): Promise<WorkOrder[]>;
```

### Row-Level Security (Future)

For PostgreSQL, enable RLS policies as an additional safety net:

```sql
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON work_orders
  USING (tenant_id = current_setting('app.tenant_id'));
```

---

# 🔐 Encryption

---

## At Rest

| Data | Method | Notes |
|---|---|---|
| Database | AES-256 (TDE) | PostgreSQL transparent data encryption |
| File storage | AES-256 | Encrypted at storage layer |
| Backups | AES-256 | Encrypted before storage |
| Secrets | Vault/KMS | Never stored in environment variables in production |

## In Transit

| Connection | Method | Minimum |
|---|---|---|
| Client ↔ API | TLS 1.3 | HSTS enforced |
| API ↔ Database | TLS 1.2+ | Certificate verification |
| API ↔ Kafka | TLS 1.2+ | SASL authentication |
| API ↔ Redis | TLS 1.2+ | Password + TLS |
| API ↔ External Systems | TLS 1.2+ | Per integration config |

---

# 🔑 Integration Security

---

## Supported Auth Methods for External Systems

| Method | Use Case |
|---|---|
| API Key | Simple integrations (MES webhooks) |
| OAuth 2.0 | Enterprise systems (SAP, ServiceNow) |
| SAML | Enterprise SSO for web access |
| Certificate-based (mTLS) | Machine-to-machine (IoT, MES) |
| IP Whitelisting | Additional layer for inbound webhooks |

## Webhook Security

Inbound webhooks must include:

1. HMAC signature in `X-Signature` header
2. Timestamp in `X-Timestamp` header (reject if > 5 min old)
3. IP whitelisting per integration

---

# 📋 Security Audit Trail

---

## Events That Must Be Audited

| Event | Audit Fields |
|---|---|
| Login success | userId, IP, timestamp, device |
| Login failure | attempted userId, IP, timestamp, reason |
| Permission denied | userId, endpoint, required permission |
| Work order approved | userId, workOrderId, electronic signature |
| Task reassigned | supervisorId, reason, previous assignee |
| Integration config changed | userId, integration, old/new config |
| User role changed | adminId, targetUserId, old/new role |
| Tenant config changed | adminId, setting, old/new value |

## 21 CFR Part 11 Requirements

For pharma compliance:

1. **Electronic signatures** are required for approvals and compliance-critical actions
2. **Audit trails** must be append-only and tamper-proof
3. **User identity** must be verified before signing (re-authentication)
4. **Meaning of signature** must be recorded (e.g., "Approved", "Reviewed", "Verified")

---

# 🚨 Secrets Management

---

## Rules

1. **Never store secrets in `.env` files in production** — use a secrets manager (AWS Secrets Manager, HashiCorp Vault, Azure Key Vault)
2. **Never log secrets** — mask all sensitive values in logs
3. **Rotate credentials** on a defined schedule:
   - JWT signing keys: 90 days
   - Database passwords: 90 days
   - API keys: 180 days
   - Integration credentials: per integration policy

## Development Environment

For local development only, secrets may be stored in `.env` files that are `.gitignore`d.

---

# 🛡️ Input Validation

---

1. All request bodies must be validated before reaching application services
2. Use class-validator decorators or Zod schemas in the delivery layer
3. Sanitize all string inputs against XSS
4. Validate enum values against defined domain enums
5. Reject unknown/extra fields in request bodies
6. Enforce maximum payload size (1MB default)

---

# 🔒 Rate Limiting

---

| Scope | Strategy |
|---|---|
| Per tenant | Token bucket (100 req/min for writes, 500 for reads) |
| Per user | Sliding window (50 req/min) |
| Login endpoint | Fixed window (10 attempts/min, then lockout for 15 min) |

---

# 🛑 Security Anti-Patterns

* ❌ Storing JWT in localStorage (use httpOnly cookies)
* ❌ Exposing stack traces in API responses
* ❌ Using `*` CORS in production
* ❌ Trusting client-supplied `tenantId` without JWT validation
* ❌ Logging full request/response bodies (may contain PII)
* ❌ Using shared database users across tenants
