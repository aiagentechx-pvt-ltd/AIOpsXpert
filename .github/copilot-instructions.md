# GitHub Copilot Instructions for AIOpsXpert

You MUST read and follow ALL of the following specification files before writing or modifying any code in this repository. These files contain mandatory architectural rules, coding standards, and design system requirements.

## Mandatory Reading (Read ALL before changing code)

1. **`AGENTS.md`** — Master architecture rules, dependency flow, non-negotiable boundaries, tenant isolation, observability, DI patterns
2. **`FEATURES.md`** — Feature tracker with implementation status, domain models, API endpoints, and business rules for every feature
3. **`FRONTEND_RULES.md`** — Mobile-first design, Lighthouse targets (≥90), lazy loading, i18n (next-intl/react-i18next), accessibility (WCAG 2.1 AA), design system tokens, component patterns, offline support
4. **`BACKEND_RULES.md`** — 5-layer architecture, controller rules (delegate only), service rules (orchestrate only), business engine purity (no framework imports), API contract rules, event bus patterns, module organization
5. **`DATABASE_RULES.md`** — Domain models (plain TS), repository interfaces (tenant-aware), TypeORM entities (soft delete, versioning), mappers, tenant isolation, migrations, query performance, audit compliance
6. **`API_SPEC.md`** — API routes, BaseResponse envelope, pagination, authentication headers, error codes, rate limiting
7. **`SECURITY.md`** — JWT consumption from IAM, RBAC permissions, tenant isolation, encryption, integration auth, audit trail
8. **`ERROR_HANDLING.md`** — Domain error classes, error-to-HTTP mapping, intlCode for i18n, logging format, validation error shape
9. **`TESTING_STRATEGY.md`** — Test pyramid (70% unit / 20% integration / 10% E2E), Vitest tooling, coverage targets, GMP validation
10. **`AI_AGENT_SPEC.md`** — AI agent types, decision boundaries, LLM integration guardrails

## Critical Rules Summary

### Architecture
- **Dependency flow:** Controller → Service → Engine → Domain → Repository Interface ← Infrastructure Implementation
- **Domain libraries (`libs/domain`, `libs/workflow`, `libs/assignment`, `libs/audit`) must NEVER import NestJS, TypeORM, Express, Kafka, Redis, or any framework/infrastructure package**
- Business logic belongs in pure engine libraries, NOT in controllers or repositories
- Application services orchestrate only: load → engine → save → publish

### Tenant Isolation
- Every repository query MUST filter by `tenantId`
- `tenantId` comes from `TenantContext` (extracted from JWT), never from request body
- Cross-tenant queries are forbidden in application services

### Frontend
- Mobile-first design: write base styles for mobile, add `md:` and `lg:` overrides
- NO hardcoded user-facing strings: use i18n (`useTranslations()` on web, `useTranslation()` on mobile)
- Every data-fetching component must handle loading, error, and empty states
- Lighthouse Performance ≥ 90, Accessibility ≥ 95
- Lazy load page components with `next/dynamic`
- Use design tokens from CSS custom properties, never raw color values

### Backend
- Controllers do 4 things only: accept input, extract tenant context, call service, return result
- No `BadRequestException` or NestJS exception types in business code — throw domain errors
- Services do NOT catch domain errors — let them propagate to the global exception filter
- Inject via DI tokens, never `new` inline
- One module per feature domain

### Database
- Domain models are plain TypeScript — no decorators, no ORM imports
- Repository interfaces accept `tenantId` on every method
- Soft delete only (never hard delete) — audit compliance requires data immutability
- Explicit mapper functions between entities and domain models
- Store enums as strings, not integers

### Error Handling
- Domain errors are plain `Error` subclasses (no framework types)
- Global exception filter maps domain errors → HTTP status codes + `intlCode`
- Never expose stack traces, SQL, or file paths in API responses

## Project Structure

```
apps/
  api/          → NestJS backend (feature-aligned modules)
  web/          → Next.js 14 dashboard (App Router)
                  (the React Native app lives in the separate aiopsxpert-mobile repo)

libs/
  domain/       → Pure domain models + repository interfaces (NO framework imports)
  database/     → TypeORM entities + repository implementations + mappers
  workflow/     → Work order lifecycle engine (pure TS)
  assignment/   → Worker selection engine (pure TS)
  audit/        → Audit trail engine (pure TS)
  auth/         → RBAC model (pure TS)
  event-bus/    → Event bus abstraction + adapters
  integration/  → Connector framework
  api-contracts/→ DTOs + request/response types
  api-client/   → Client SDK
  ui/           → Shared UI components
  utils/        → Generic helpers
```
