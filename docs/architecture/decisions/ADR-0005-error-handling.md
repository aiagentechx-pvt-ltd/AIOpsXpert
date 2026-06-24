# ADR-0005 — Pure Domain Errors + Global Exception Filter

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision)
- **Scope:** All error generation, propagation, and response shaping across the codebase
- **Related:** [ERROR_HANDLING.md](../../../ERROR_HANDLING.md), [BACKEND_RULES.md](../../../BACKEND_RULES.md), [ADR-0002](ADR-0002-layered-architecture-framework-independence.md)

---

## Context

Error handling is one of the highest-frequency leakage points between framework and business code. Two common anti-patterns kill maintainability:

1. **Domain code throws framework errors.** `throw new BadRequestException(...)` inside a business engine couples the engine to NestJS forever. Replacing NestJS with another runtime requires rewriting every engine.
2. **Application services catch and re-wrap.** Try/catch in every service that translates domain errors to HTTP exceptions duplicates the mapping in dozens of files, drifts over time, and obscures stack traces.

We also need to support **internationalization** — error messages must be translatable on the client without depending on the server's locale, which means the server must emit a stable `intlCode` per error type.

## Decision

### Domain layer throws pure errors

Business engines (`libs/workflow`, `libs/assignment`, `libs/audit`, `libs/billing`, `libs/process-workflow`, etc.) throw plain TypeScript error classes. These classes **must not** extend or import any framework-specific exception type. Examples already in the codebase:

- `VersionConflictError(entity, id, expectedVersion, actualVersion)`
- `InvalidTransitionError(entity, id, from, to)`
- `CircularDependencyError(...)`
- `NoEligibleWorkerError(...)`
- `MissingBreakdownReasonError(taskId)`
- `MissingCompletionPhotoError(taskId)`
- `DuplicateWorkRequestError(assetId)`
- `ProcedureNotEditableError(procedureId, status)`
- `SafetyViolationError(taskId, message)`
- `InsufficientStockError(partId, requested, available)`
- `InvalidCreditConfigError(...)`

Every domain error has a stable class name. Adding a new error class is the standard way to communicate a new failure mode; renames are breaking changes.

### Application services do not catch and re-wrap

Application services in `apps/api/modules/*/services` orchestrate (load, call engine, save, publish) and let domain errors propagate. Throwing `BadRequestException` or `NotFoundException` from inside an application service is forbidden.

Services may catch infrastructure errors (e.g., a Redis timeout) for retry or fallback purposes, but must not catch domain errors.

### Global exception filter maps domain → HTTP

A single global `NestJS ExceptionFilter` in `apps/api` is responsible for:

1. Mapping each domain error class to an HTTP status code (table in [ERROR_HANDLING.md](../../../ERROR_HANDLING.md)).
2. Wrapping the response in the `BaseResponse` envelope from `libs/api-contracts`:
   ```json
   {
     "success": false,
     "data": null,
     "error": { "code": "VERSION_CONFLICT", "message": "...", "details": {} },
     "intlCode": "ERROR_VERSION_CONFLICT"
   }
   ```
3. Attaching an `intlCode` for client-side i18n lookup.
4. Logging the error with structured fields: `requestId`, `correlationId`, `traceId`, `userId`, `tenantId`, error class, sanitised payload (see [ADR-0007](ADR-0007-observability-contract.md)).
5. **Never** exposing stack traces, SQL query text, internal file paths, or ORM error messages in the API response. Sanitisation is mandatory; the original error is preserved in logs only.

### Response interceptor handles success path

Successful responses are wrapped by a global `BaseResponseInterceptor` — controllers return raw data; the interceptor wraps in `{ success: true, data: <result> }`. This keeps controllers free of envelope boilerplate (see [ADR-0008-base-response-and-i18n.md] — to be written).

### Error code → HTTP status mapping is stable

The mapping table is part of the public API contract. Changing an HTTP status for an existing error code is a breaking change requiring a version bump on affected endpoints.

| Domain Error Class | HTTP Status | `error.code` | `intlCode` |
| --- | --- | --- | --- |
| `VersionConflictError` | 409 | `VERSION_CONFLICT` | `ERROR_VERSION_CONFLICT` |
| `InvalidTransitionError` | 400 | `INVALID_TRANSITION` | `ERROR_INVALID_TRANSITION` |
| `CircularDependencyError` | 400 | `CIRCULAR_DEPENDENCY` | `ERROR_CIRCULAR_DEPENDENCY` |
| `NoEligibleWorkerError` | 400 | `NO_ELIGIBLE_WORKER` | `ERROR_NO_ELIGIBLE_WORKER` |
| `SafetyViolationError` | 400 | `SAFETY_VIOLATION` | `ERROR_SAFETY_VIOLATION` |
| `InsufficientStockError` | 409 | `INSUFFICIENT_STOCK` | `ERROR_INSUFFICIENT_STOCK` |
| Missing JWT / invalid sig | 401 | `UNAUTHORIZED` | `ERROR_UNAUTHORIZED` |
| Permission denied | 403 | `FORBIDDEN` | `ERROR_FORBIDDEN` |
| Tenant mismatch | 403 | `TENANT_MISMATCH` | `ERROR_TENANT_MISMATCH` |
| Validation failed | 400 | `VALIDATION_ERROR` | `ERROR_VALIDATION` |
| Rate limit | 429 | `RATE_LIMITED` | `ERROR_RATE_LIMITED` |
| Unknown | 500 | `INTERNAL_ERROR` | `ERROR_INTERNAL` |

Full mapping is maintained in [ERROR_HANDLING.md](../../../ERROR_HANDLING.md) and is authoritative.

## Alternatives considered

- **Throw HTTP exceptions everywhere.** Simple, but couples every line to NestJS and forces every business test to set up a mock filter. Rejected by ADR-0002.
- **Return `Result<T, E>` from every domain function.** Functional-style error handling. Verbose with TypeScript's lack of pattern matching; would force a full codebase rewrite. Rejected.
- **One giant `MmsError` enum.** Loses type information about which call sites can throw which errors. Rejected.

## Consequences

**Positive**
- Business engines have zero NestJS coupling on the error path.
- Adding a new error type is a one-line class plus one filter mapping entry.
- All error responses share a single envelope shape — clients implement error handling once.
- i18n is built in via `intlCode`; the client never depends on the server's locale.
- No stack traces or SQL leaks in API responses (OWASP A05).

**Negative / Costs**
- Two layers must stay in sync: the domain error class and the filter mapping. Mitigation: a single registration file in `apps/api` houses the mapping; lint check (planned) requires a mapping entry for every exported domain error class.
- Tests for application services must assert that domain errors propagate (not catch them).

## Enforcement

- ESLint rule (planned): forbid `import { BadRequestException, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common'` outside `apps/api/src/common/filters/`.
- Code review: any try/catch in an application service must justify why catching is correct (almost always: infrastructure retry, not domain).

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised error-handling strategy as ADR. |
