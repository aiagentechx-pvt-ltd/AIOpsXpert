# 📡 AIOpsXpert API Specification

---

## Base URL

```
/api/v1
```

All endpoints are versioned. When breaking changes are introduced, a new version prefix is created (`/api/v2`). Old versions are supported for a minimum of 6 months after deprecation notice.

---

## Standard Response Envelope

Every response follows the `BaseResponse<T>` contract from `libs/api-contracts`:

```json
{
  "success": true,
  "data": { ... },
  "intlCode": "WORK_ORDER_CREATED"
}
```

Error responses:

```json
{
  "success": false,
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "Work order WO-123 expected version 2, received 3"
  },
  "intlCode": "ERROR_VERSION_CONFLICT"
}
```

---

## Authentication

All endpoints (except `/health`) require a valid JWT Bearer token:

```
Authorization: Bearer <token>
```

The JWT payload contains:

```json
{
  "sub": "user_id",
  "tenantId": "tenant_id",
  "role": "supervisor",
  "permissions": ["work-order:create", "task:assign"]
}
```

---

## Common Headers

| Header | Required | Description |
|---|---|---|
| `Authorization` | Yes | JWT Bearer token |
| `X-Tenant-Id` | Yes | Tenant identifier (must match JWT `tenantId`) |
| `X-Request-Id` | Optional | Client-generated request ID for tracing |
| `X-Correlation-Id` | Optional | Correlation ID for cross-system tracing |

---

## Common Query Parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| `page` | integer | 1 | Page number (1-indexed) |
| `limit` | integer | 20 | Items per page (max 100) |
| `sortBy` | string | `createdAt` | Field to sort by |
| `sortOrder` | string | `desc` | Sort direction (`asc` or `desc`) |

---

## Pagination Response Shape

```json
{
  "success": true,
  "data": {
    "items": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 142,
      "totalPages": 8
    }
  }
}
```

---

# 🏭 Asset Endpoints

---

## POST /assets/categories

Create a new asset category.

**Auth:** `asset:create` permission required

**Request Body:**

```json
{
  "name": "Rotating Equipment",
  "industryType": "pharma",
  "criticalityDefault": "high"
}
```

**Response:** `201 Created`

```json
{
  "success": true,
  "data": {
    "id": "cat_abc123",
    "tenantId": "tenant_demo",
    "name": "Rotating Equipment",
    "industryType": "pharma",
    "criticalityDefault": "high"
  },
  "intlCode": "ASSET_CATEGORY_CREATED"
}
```

---

## GET /assets/categories

List all asset categories for the tenant.

**Auth:** `asset:read` permission required

**Response:** `200 OK` (paginated)

---

## GET /assets/categories/:id

Get a single asset category.

**Auth:** `asset:read` permission required

**Response:** `200 OK`

**Error:** `404 Not Found` with `intlCode: "ASSET_CATEGORY_NOT_FOUND"`

---

# ⚙️ Work Order Endpoints

---

## POST /work-orders

Create a new work order.

**Auth:** `work-order:create` permission required

**Request Body:**

```json
{
  "type": "breakdown",
  "priority": "high",
  "assetIds": ["asset_pump_900"]
}
```

**Response:** `201 Created`

```json
{
  "success": true,
  "data": {
    "workOrder": {
      "id": "wo_abc123",
      "tenantId": "tenant_demo",
      "type": "breakdown",
      "priority": "high",
      "status": "created",
      "createdBy": "user_supervisor_1",
      "createdAt": "2026-05-01T10:00:00Z",
      "progressPercentage": 0,
      "version": 1
    },
    "history": { ... }
  },
  "intlCode": "WORK_ORDER_CREATED"
}
```

---

## GET /work-orders

List work orders with tasks and history.

**Auth:** `work-order:read` permission required

**Query Params:** Standard pagination + `status`, `priority`, `type` filters

**Response:** `200 OK` (paginated)

---

## GET /work-orders/:id/tasks

List tasks for a specific work order.

**Auth:** `work-order:read` permission required

---

## POST /work-orders/:id/tasks/generate

Generate tasks from a checklist template.

**Auth:** `work-order:update` permission required

**Request Body:**

```json
{
  "checklistCategoryId": "category_rotating_equipment",
  "assetIds": ["asset_pump_900"],
  "assetStrategy": "per_asset"
}
```

---

## POST /work-orders/:id/approve

Approve a completed work order.

**Auth:** `work-order:update` permission required (Supervisor/Admin only)

**Request Body:**

```json
{
  "byUserId": "user_supervisor_1",
  "reason": "All tasks completed and verified"
}
```

---

# 📋 Task Endpoints

---

## POST /tasks/:taskId/assign

Assign a task to the best available worker.

**Auth:** `task:assign` permission required

**Request Body:**

```json
{
  "supervisorTriggered": true,
  "allowCrossSkill": false
}
```

---

## POST /tasks/:taskId/start

Start an assigned task.

**Auth:** `task:execute` permission required

**Request Body:**

```json
{
  "byUserId": "user_mechanic_1",
  "expectedVersion": 1,
  "reason": "Starting repair"
}
```

---

## POST /tasks/:taskId/complete

Complete an in-progress task.

**Auth:** `task:execute` permission required

---

## POST /tasks/:taskId/reassign

Reassign a task to a different worker.

**Auth:** `task:assign` permission required

**Request Body:**

```json
{
  "byUserId": "user_supervisor_1",
  "expectedVersion": 2,
  "reason": "Worker unable to fix",
  "cause": "unable_to_fix",
  "supervisorTriggered": true,
  "allowCrossSkill": true
}
```

---

# 🧪 Inspection Endpoints

---

## POST /work-orders/:id/inspections

Create an inspection record.

**Auth:** `work-order:update` permission required

**Request Body:**

```json
{
  "assetId": "asset_pump_900",
  "inspectorId": "user_supervisor_1",
  "status": "passed",
  "remarks": "All checks passed",
  "items": [
    { "name": "Visual check", "status": "passed" },
    { "name": "Vibration test", "status": "passed" }
  ]
}
```

---

## GET /work-orders/:id/inspections

List inspections for a work order.

**Auth:** `work-order:read` permission required

---

# 📱 QR / Mobile Endpoints

---

# Incident Command Endpoints

---

## POST /incidents

Create an incident command record for high-priority operational events.

**Auth:** `work-order:create` or incident-management permission required.

**Request Body:**

```json
{
  "title": "ICU ventilator outage",
  "description": "Two ventilators unavailable in ICU bay 2",
  "priority": "critical",
  "affectedAssetIds": ["asset_vent_1"],
  "linkedWorkOrderIds": ["wo_123"],
  "stakeholderIds": ["user_facility_head"]
}
```

## GET /incidents

List open incidents for the current tenant. Optional `status` query filters by lifecycle status.

## GET /incidents/:id

Get a single incident by ID.

## GET /incidents/asset/:assetId

List incidents affecting an asset.

## POST /incidents/:id/acknowledge

Transition `triggered -> acknowledged` using the authenticated user as acknowledger.

## POST /incidents/:id/dispatch

Transition `acknowledged -> dispatched`.

```json
{
  "commanderId": "user_htm_lead_1"
}
```

## POST /incidents/:id/contain

Transition `dispatched -> contained`.

## POST /incidents/:id/resolve

Transition `contained -> resolved`.

```json
{
  "resolutionSummary": "Spare battery replaced and ventilator validated"
}
```

## POST /incidents/:id/review

Transition `resolved -> reviewed`.

```json
{
  "postIncidentNotes": "Closeout accepted by facility head"
}
```

Invalid lifecycle transitions return `400` with `ERROR_INVALID_TRANSITION`.

---

## GET /qr/assets/:assetId

Get the QR action view for an asset.

**Auth:** `asset:read` permission required

**Response:**

```json
{
  "success": true,
  "data": {
    "assetId": "asset_pump_900",
    "activeWorkOrders": [...],
    "tasks": [
      {
        "id": "task_abc",
        "status": "assigned",
        "availableAction": "start",
        "assignment": { ... }
      }
    ]
  }
}
```

---

# 📊 Dashboard Endpoints

---

## GET /dashboard

Get supervisor dashboard metrics.

**Auth:** `dashboard:read` permission required

**Response:**

```json
{
  "success": true,
  "data": {
    "metrics": {
      "activeWorkOrders": 3,
      "idleWorkers": 1,
      "slaWarnings": 2,
      "failedIntegrations": 0
    },
    "workerLoad": [...],
    "activeWorkOrders": [...],
    "integrationLogs": [...]
  }
}
```

---

## GET /health

Health check endpoint (no auth required).

**Response:**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "aiopsxpert-api",
    "timestamp": "2026-05-01T10:00:00Z"
  }
}
```

---

# ⚠️ Error Codes

| HTTP Status | Domain Error | `intlCode` | Description |
|---|---|---|---|
| `400` | `ValidationError` | `ERROR_VALIDATION` | Request body validation failed |
| `400` | `InvalidTransitionError` | `ERROR_INVALID_TRANSITION` | Invalid state transition attempted |
| `400` | `NoEligibleWorkerError` | `ERROR_NO_ELIGIBLE_WORKER` | No active worker available for assignment |
| `401` | `UnauthorizedError` | `ERROR_UNAUTHORIZED` | Missing or invalid JWT |
| `403` | `ForbiddenError` | `ERROR_FORBIDDEN` | Insufficient permissions |
| `404` | `NotFoundError` | `ERROR_NOT_FOUND` | Entity not found |
| `409` | `VersionConflictError` | `ERROR_VERSION_CONFLICT` | Optimistic concurrency conflict |
| `429` | `RateLimitError` | `ERROR_RATE_LIMITED` | Too many requests |
| `500` | `InternalError` | `ERROR_INTERNAL` | Unexpected server error |

---

# 🔒 Rate Limiting

| Endpoint Pattern | Limit |
|---|---|
| `POST /work-orders` | 100 req/min per tenant |
| `POST /tasks/*/assign` | 200 req/min per tenant |
| `GET /*` | 500 req/min per tenant |
| `POST /work-orders/*/inspections` | 50 req/min per tenant |
