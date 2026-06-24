# ADR-0004 — IAM Boundary: AIOpsXpert as Pure JWT Consumer

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision)
- **Scope:** All authentication, authorization, user/role/tenant management
- **Related:** [SECURITY.md](../../../SECURITY.md), [AGENTS.md](../../../AGENTS.md), [ADR-0006](ADR-0006-tenant-isolation.md)

---

## Context

AIAgentechX operates multiple products (AIOpsXpert and others sharing tenant identities). A centralized **IAM** (Identity & Access Management) product issues identity, manages users, roles, tenants, and SSO. AIOpsXpert must consume IAM tokens but never duplicate IAM's responsibilities.

A common failure mode in enterprise SaaS is for each product to grow its own user management — leading to identity drift, duplicate user records across products, inconsistent role definitions, and a sales-cycle nightmare for the customer ("which product do I provision the user in?"). We refuse that path from day one.

## Decision

AIOpsXpert is a **pure JWT consumer**. The IAM product is the sole authority for:

- User registration, login, password reset, MFA enrolment
- Tenant provisioning and lifecycle
- Role definition and assignment
- Permission catalogue and assignment
- Menu / theme / branding configuration
- SSO (SAML 2.0, OIDC) and federation
- Token issuance, refresh, and revocation

**AIOpsXpert responsibilities (all within the JWT consumption boundary):**

1. **Validate** JWT signature using IAM's public key (RS256 only; HS256 forbidden).
2. **Extract** standard claims: `sub` (userId), `tenantId`, `role`, `permissions`, `iat`, `exp`, `iss`, `aud`.
3. **Build** an `AuthenticatedPrincipal` (in `libs/auth`) for use by NestJS guards.
4. **Check** permissions against requested actions using the pure `can()` function in `libs/auth`.
5. **Filter** every repository query by the JWT's `tenantId` (see [ADR-0006](ADR-0006-tenant-isolation.md)).
6. **Manage AIOpsXpert-specific business configuration** keyed by the IAM `tenantId` — SLA policies, industry type, calibration settings, GPS rules, definition overlays, ai routing. This configuration is not user/role data; it is operational policy.

**JWT validation contract:**

| Parameter | Value |
| --- | --- |
| Algorithm | RS256 (only) |
| Public key source | IAM JWKS endpoint (`IAM_JWKS_URL`) preferred; static `IAM_PUBLIC_KEY` fallback for air-gapped deploys |
| Issuer claim | Must equal `iss` configured per environment |
| Audience claim | Must equal `aiopsxpert` |
| Clock skew tolerance | 30 seconds |
| Cache TTL for JWKS | 10 minutes; refresh on `kid` miss |

**Strictly forbidden in AIOpsXpert:**

- Login, registration, password reset endpoints.
- User CRUD endpoints. (`GET /users` to list workers is allowed only if it queries the IAM-synced read model, not an AIOpsXpert-owned `users` table.)
- Role / permission CRUD endpoints.
- Token issuance, refresh, revocation endpoints. The client refreshes directly with IAM.
- HS256 JWTs; symmetric keys; client-supplied tenantId in any form.
- Caching of IAM users beyond a synchronised read-only mirror table (`identity_principal_cache`) used for performance — never authoritative.

## Alternatives considered

- **Self-contained auth in AIOpsXpert.** Faster initial standup, but identity drift across the AIAgentechX product portfolio guarantees customer pain by month 12. Rejected.
- **OAuth2 client to a third-party IdP (Auth0, Okta).** Acceptable from a security standpoint, but does not solve the multi-product identity story — we still need IAM as a logical product on top.
- **AIOpsXpert issues its own JWTs after exchanging an IAM token.** Double-hop tokens add complexity, two key rotation schedules, and a second validation path. Rejected unless a future cross-region deployment forces it.

## Consequences

**Positive**
- Single source of truth for identity across products.
- Auth audits scope to IAM; AIOpsXpert audits cover business actions only.
- IAM features (MFA, conditional access, device trust, session policies) propagate to AIOpsXpert without AIOpsXpert changes.
- New AIAgentechX products inherit identity for free.

**Negative / Costs**
- AIOpsXpert cannot operate without IAM. Mitigation: IAM is operated on the same SLA tier as AIOpsXpert; a 24-hour AIOpsXpert-only emergency static-key bootstrap procedure exists in runbooks.
- IAM changes (claim shape, role names, permission codes) require coordinated releases. Mitigation: claim shape is versioned; AIOpsXpert reads only documented contract fields.
- Local dev requires an IAM instance or a stubbed JWKS endpoint. Stub provided in `apps/api/test/iam-stub`.

## Enforcement

- `IamTokenVerifier` in `libs/auth` is the only JWT-validating code path; all guards use it.
- Code review: any PR that adds an endpoint matching `/auth/*`, `/users` (write), `/roles`, `/permissions` is rejected unless it is an IAM-synced read endpoint.
- Production deploys with `IAM_JWKS_URL` unset fail health checks.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised IAM boundary as ADR. |
