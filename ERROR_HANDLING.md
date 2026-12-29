# ⚠️ AIOpsXpert Error Handling Specification

---

## Overview

This document defines how errors are created, propagated, and returned across all layers. Every error in the system must be traceable, translatable (i18n), and never expose internal implementation details to clients.

---

# 🏗️ Error Flow Architecture

```text
Domain/Business Engine
  → throws pure domain error (VersionConflictError, InvalidTransitionError, etc.)
  ↓
Application Service (orchestrator)
  → catches domain error, re-throws as-is (does NOT catch or translate)
  ↓
NestJS Exception Filter (delivery layer)
  → maps domain error → HTTP status code + BaseResponse
  → adds intlCode for client-side i18n
  → logs error with requestId, correlationId, traceId
  ↓
Client receives BaseResponse with success: false
```

---

# 📦 Error Response Contract

All error responses use the `BaseResponse` envelope:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "Work order WO-123 expected version 2, received 3",
    "details": {}
  },
  "intlCode": "ERROR_VERSION_CONFLICT"
}
```

### Fields

| Field | Type | Required | Description |
|---|---|---|---|
| `success` | boolean | Yes | Always `false` for errors |
| `data` | null | Yes | Always `null` for errors |
| `error.code` | string | Yes | Machine-readable error code (UPPER_SNAKE_CASE) |
| `error.message` | string | Yes | Human-readable description (English default) |
| `error.details` | object | No | Additional context (field-level validation errors, etc.) |
| `intlCode` | string | Yes | Internationalization key for client-side message lookup |

---

# 🗺️ Domain Error → HTTP Status Mapping

---

## Business Domain Errors (from `libs/domain`, `libs/workflow`, `libs/assignment`, `libs/audit`)

| Domain Error Class | HTTP Status | Error Code | intlCode |
|---|---|---|---|
| `VersionConflictError` | `409 Conflict` | `VERSION_CONFLICT` | `ERROR_VERSION_CONFLICT` |
| `PayoutConflictError` | `409 Conflict` | `PAYOUT_CONFLICT` | `ERROR_PAYOUT_CONFLICT` |
| `InsufficientStockError` | `409 Conflict` | `INSUFFICIENT_STOCK` | `ERROR_INSUFFICIENT_STOCK` |
| `InvalidTransitionError` | `400 Bad Request` | `INVALID_TRANSITION` | `ERROR_INVALID_TRANSITION` |
| `IncidentTransitionError` | `400 Bad Request` | `INVALID_TRANSITION` | `ERROR_INVALID_TRANSITION` |
| `CircularDependencyError` | `400 Bad Request` | `CIRCULAR_DEPENDENCY` | `ERROR_CIRCULAR_DEPENDENCY` |
| `NoEligibleWorkerError` | `400 Bad Request` | `NO_ELIGIBLE_WORKER` | `ERROR_NO_ELIGIBLE_WORKER` |
| `AiCredentialUnreadableError` | `422 Unprocessable Entity` | `AI_CREDENTIAL_UNREADABLE` | `ERROR_AI_CREDENTIAL_UNREADABLE` |
| `AiRoutingNotConfiguredError` | `422 Unprocessable Entity` | `AI_ROUTING_NOT_CONFIGURED` | `ERROR_AI_ROUTING_NOT_CONFIGURED` |

## Application-Level Errors

| Error | HTTP Status | Error Code | intlCode |
|---|---|---|---|
| Entity not found | `404 Not Found` | `NOT_FOUND` | `ERROR_NOT_FOUND` |
| Validation failed | `400 Bad Request` | `VALIDATION_ERROR` | `ERROR_VALIDATION` |
| Body is not valid JSON (fixed message) | `400 Bad Request` | `VALIDATION_ERROR` | `ERROR_VALIDATION` |
| Body is too large (fixed message) | `413 Payload Too Large` | `PAYLOAD_TOO_LARGE` | `ERROR_PAYLOAD_TOO_LARGE` |
| Body has an unknown character set or encoding (fixed message) | `415 Unsupported Media Type` | `UNSUPPORTED_MEDIA_TYPE` | `ERROR_UNSUPPORTED_MEDIA_TYPE` |
| Body cannot be unpacked (fixed message) | `400 Bad Request` | `VALIDATION_ERROR` | `ERROR_VALIDATION` |
| Duplicate entity | `409 Conflict` | `DUPLICATE_ENTITY` | `ERROR_DUPLICATE` |

## Security Errors

| Error | HTTP Status | Error Code | intlCode |
|---|---|---|---|
| Missing/invalid JWT | `401 Unauthorized` | `UNAUTHORIZED` | `ERROR_UNAUTHORIZED` |
| Expired sign-in. Message: `Your sign-in has expired. Please sign in again.` | `401 Unauthorized` | `UNAUTHORIZED` | `ERROR_UNAUTHORIZED` |
| Insufficient permissions | `403 Forbidden` | `FORBIDDEN` | `ERROR_FORBIDDEN` |
| Tenant mismatch | `403 Forbidden` | `TENANT_MISMATCH` | `ERROR_TENANT_MISMATCH` |
| Rate limit exceeded | `429 Too Many Requests` | `RATE_LIMITED` | `ERROR_RATE_LIMITED` |

## Infrastructure Errors

| Error | HTTP Status | Error Code | intlCode |
|---|---|---|---|
| Database unavailable | `503 Service Unavailable` | `SERVICE_UNAVAILABLE` | `ERROR_SERVICE_UNAVAILABLE` |
| Kafka publish failed | `502 Bad Gateway` | `EVENT_PUBLISH_FAILED` | `ERROR_EVENT_PUBLISH_FAILED` |
| Integration timeout | `504 Gateway Timeout` | `INTEGRATION_TIMEOUT` | `ERROR_INTEGRATION_TIMEOUT` |
| Unexpected error | `500 Internal Server Error` | `INTERNAL_ERROR` | `ERROR_INTERNAL` |

---

# 🚫 Critical Rules

---

## What Must NEVER Appear in Error Responses

1. **Stack traces** — never expose internal call stacks
2. **SQL queries** — never expose database query details
3. **Internal file paths** — never expose server filesystem paths
4. **Framework-specific error types** — never expose `TypeORMError`, `NestJS` internal types
5. **Full entity data** — never include sensitive entity data in error messages

## What Must ALWAYS Be Logged (Server-Side)

1. Full stack trace (for debugging)
2. `requestId`, `correlationId`, `traceId`
3. Authenticated `userId` and `tenantId`
4. Request method, URL, and sanitized body
5. Error class name and message
6. Timestamp in ISO 8601 format

---

# 🏗️ Implementation

---

## Domain Errors (in `libs/domain`, `libs/workflow`, `libs/assignment`)

Domain errors are plain TypeScript classes extending `Error`. They contain NO framework imports.

An error that `libs/database` also throws lives in `libs/domain`, because `libs/database` may not import the engines.

```typescript
// libs/domain/src/version-conflict.error.ts
export class VersionConflictError extends Error {
  constructor(entity: string, id: string, expected: number, actual: number) {
    super(`${entity} ${id} expected version ${expected}, received ${actual}`);
    this.name = 'VersionConflictError';
  }
}
```

## Exception Filter (in `apps/api`)

A global NestJS exception filter catches all errors and maps them to the `BaseResponse` shape:

```typescript
// apps/api/src/filters/global-exception.filter.ts
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    // 1. Identify error type
    // 2. Map to HTTP status + error code + intlCode
    // 3. Log with trace context
    // 4. Return BaseResponse with success: false
  }
}
```

## Validation Errors

Validation errors include field-level details:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": {
      "fields": [
        { "field": "priority", "message": "Must be one of: low, medium, high, critical" },
        { "field": "type", "message": "Required field" }
      ]
    }
  },
  "intlCode": "ERROR_VALIDATION"
}
```

---

# 🌐 Internationalization (i18n)

---

## `intlCode` Usage

Every response (success and error) includes an `intlCode`. The client uses this to look up the appropriate localized message.

```typescript
// Client-side example
const message = intl.formatMessage({ id: response.intlCode });
```

In the web app, every client in `libs/api-client` throws an `ApiRequestError` for a failed request. It carries the HTTP `status`, the `intlCode` and the API's `error.message`; a list of validation messages is joined with `; `:

```typescript
if (error instanceof ApiRequestError && error.intlCode === 'ERROR_VERSION_CONFLICT') {
  // Someone else changed the record first: say so and reload it.
}
```

## Standard intlCode Naming Convention

```text
Success: {ENTITY}_{ACTION}_{RESULT}
  → WORK_ORDER_CREATED
  → TASK_ASSIGNED
  → INSPECTION_CREATED

Error: ERROR_{ERROR_TYPE}
  → ERROR_VERSION_CONFLICT
  → ERROR_NOT_FOUND
  → ERROR_VALIDATION
```

---

# 📋 Error Logging Format

---

All error logs must use structured JSON format:

```json
{
  "level": "error",
  "timestamp": "2026-05-01T10:30:00.000Z",
  "requestId": "req_abc123",
  "correlationId": "corr_xyz789",
  "traceId": "trace_def456",
  "userId": "user_mechanic_1",
  "tenantId": "tenant_demo",
  "method": "POST",
  "url": "/api/v1/tasks/task_123/start",
  "errorCode": "VERSION_CONFLICT",
  "errorMessage": "WoTask task_123 expected version 2, received 3",
  "stack": "VersionConflictError: WoTask task_123 expected...\n  at WorkflowEngine.assertVersion..."
}
```
