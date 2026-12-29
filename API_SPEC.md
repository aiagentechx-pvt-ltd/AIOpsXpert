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

## PUT /assets/:id/contract

Set how the tenant holds an asset, and the service contract it is rented, leased or maintained under.

**Auth:** `settings:manage` permission required

**Request Body:**

```json
{ "ownership": "leased", "contractId": "4be0643f-1d98-473b-97cd-ca98a65347dd" }
```

- `ownership`: `owned`, `rented`, `leased`, `franchised` or `amc`.
- `contractId`: required; the id of the contract, or `null` for none. `owned` and `franchised` assets have no contract, so they need `null`.

**Response:** `200 OK` with the asset, as in `GET /assets/:id`. `ownershipContractRef` holds the id of the contract and is left out when there is none.

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: a field is missing or not valid, or an `owned` or `franchised` asset names a contract.
- `401` with `intlCode: "ERROR_UNAUTHORIZED"`: the token carries no user id; a change needs one for its audit row.
- `403` with `intlCode: "ERROR_FORBIDDEN"`: the user lacks `settings:manage`.
- `404` with `intlCode: "ERROR_NOT_FOUND"`: the tenant has no such asset or contract.

A request that changes something writes one audit row with entity type `ASSET`, the old and new ownership and contract, and the user. The asset and its audit row are saved together: if the audit row cannot be written, the asset does not change. A request with the stored values changes nothing and writes no row.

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
  "assetIds": ["asset_pump_900"],
  "breakdownReasonId": "7b1e2c3d-0000-4000-8000-000000000001"
}
```

The creator is the signed-in user, taken from the token: `createdBy` on the work order and the user on its history and audit rows. A `createdBy` in the body is ignored.

`breakdownReasonId` is optional and applies only to breakdowns. It must be an active reason of the caller's tenant (see Breakdown Reason Endpoints). When given, the work order keeps it, a `BreakdownReasonRecorded` history row and a `BREAKDOWN_REASON_RECORDED` audit row are written, and the new work order is returned at version 2, because recording the reason is a second change to it.

**Errors for the reason** (nothing is saved):
- `404 ERROR_NOT_FOUND`: the reason does not exist or belongs to another tenant.
- `400 ERROR_VALIDATION`: the reason is deactivated, or the work order is not a breakdown.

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

## GET /work-orders/:id

One work order of the caller's tenant with its tasks and history.

**Response:** `200 OK`. The work order's fields plus `tasks`, `history` and, when a breakdown reason is recorded, `breakdownReasonName`. The name is shown even if the reason has since been deactivated. With no reason recorded, `breakdownReasonName` is absent.

**Errors:** `404 ERROR_NOT_FOUND` when the work order does not exist in the tenant. `400 ERROR_VALIDATION` when `id` is not a uuid; the same holds for `id`, `taskId` and `assetId` in the paths of the `/work-orders`, `/tasks` and `/qr/assets` routes in this document.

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

`breakdownReasonId` is optional. When given, it replaces any reason already recorded on the breakdown, with the same history row, audit row and errors as on `POST /work-orders`; the history row keeps both the previous and the new reason id. When the work-order type requires a reason, a reason recorded earlier, for example when the breakdown was raised, is enough.

`expectedVersion` is required: the version of the task the user last saw. When it is not the stored version, the answer is `409` with `intlCode: "ERROR_VERSION_CONFLICT"`; no part is taken and nothing is saved.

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

# Breakdown Reason Endpoints

A tenant keeps its own list of reasons a breakdown can happen. The tenant always comes from the token; a `tenantId` in the body or query is ignored. Every response item is a `BreakdownReasonResponse`:

```json
{ "id": "5f0c1d7e-2b53-4c6a-9d0e-8a1b2c3d4e5f", "name": "Belt snapped", "isActive": true, "version": 1 }
```

---

## GET /breakdown-reasons

List the reasons a user can pick: active ones only, ordered by name.

**Auth:** any signed-in user of the tenant; no extra permission

**Response:** `200 OK` with an array of `BreakdownReasonResponse`

---

## GET /settings/breakdown-reasons

List every reason of the tenant, deactivated ones included, ordered by name.

**Auth:** `settings:manage` permission required

**Response:** `200 OK` with an array of `BreakdownReasonResponse`

---

## POST /settings/breakdown-reasons

Add a reason. It starts active, at version 1.

**Auth:** `settings:manage` permission required

**Request Body:**

```json
{ "name": "Belt snapped" }
```

- `name`: required, 1 to 100 characters after trimming. Unique per tenant, ignoring case, among active and deactivated reasons.

**Response:** `201 Created` with the `BreakdownReasonResponse`

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: the name is empty, too long, or already used.
- `401` with `intlCode: "ERROR_UNAUTHORIZED"`: the token carries no user id; a change needs one for its audit row.
- `403` with `intlCode: "ERROR_FORBIDDEN"`: the user lacks `settings:manage`.

---

## PATCH /settings/breakdown-reasons/:id

Rename, deactivate or reactivate a reason. A deactivated reason can no longer be picked, but stays on the breakdowns that already use it.

**Auth:** `settings:manage` permission required

**Request Body:**

```json
{ "name": "Belt torn", "isActive": true, "expectedVersion": 1 }
```

- `expectedVersion`: required. The version the user last saw.
- `name`, `isActive`: optional; send only what changes.

**Response:** `200 OK` with the `BreakdownReasonResponse`; `version` is one higher.

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: the name is empty, too long, or already used.
- `401` with `intlCode: "ERROR_UNAUTHORIZED"`: the token carries no user id; a change needs one for its audit row.
- `403` with `intlCode: "ERROR_FORBIDDEN"`: the user lacks `settings:manage`.
- `404` with `intlCode: "ERROR_NOT_FOUND"`: the tenant has no reason with this id (a malformed id included).
- `409` with `intlCode: "ERROR_VERSION_CONFLICT"`: `expectedVersion` is not the stored version; someone else changed the reason first.

Each successful create and update writes one audit row with entity type `BREAKDOWN_REASON`, the old and new values, and the user.

---

# Breakdown SLA Target Endpoints

The tenant always comes from the token; a `tenantId` in the body is ignored.

---

## GET /settings/breakdown-sla-targets

List the tenant's breakdown SLA targets. A priority without a target is left out, and a breakdown of that priority is never past SLA.

**Auth:** `settings:manage` permission required

**Response:** `200 OK` with an array of `BreakdownSlaTargetResponse`. The order is not guaranteed: match the targets by `priority`.

```json
[{ "priority": "high", "responseMinutes": 15, "repairMinutes": 60, "version": 2 }]
```

---

## PUT /settings/breakdown-sla-targets

Set the targets of one or more priorities. Either all of them are saved or none. Priorities not in the request keep their targets.

**Auth:** `settings:manage` permission required

**Request Body:**

```json
{
  "targets": [
    { "priority": "high", "responseMinutes": 10, "repairMinutes": 45, "expectedVersion": 2 },
    { "priority": "low", "responseMinutes": 240, "repairMinutes": 1440 }
  ]
}
```

- `targets`: required, 1 to 4 items, one per priority.
- `priority`: `low`, `medium`, `high` or `critical`.
- `responseMinutes`: from reported to started. `repairMinutes`: from started to resolved. Both are whole minutes from 1 to 43200 (30 days).
- `expectedVersion`: the version the user last saw. Required when the priority already has a target; leave it out for its first one.

**Response:** `200 OK` with all the tenant's targets, as in `GET`. A new target has version 1; a saved change has a version one higher.

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: a field is missing or out of range, or a priority is repeated.
- `401` with `intlCode: "ERROR_UNAUTHORIZED"`: the token carries no user id; a change needs one for its audit row.
- `403` with `intlCode: "ERROR_FORBIDDEN"`: the user lacks `settings:manage`.
- `409` with `intlCode: "ERROR_VERSION_CONFLICT"`: an `expectedVersion` is not the stored version, or is missing for a priority that already has a target; someone else changed the targets first. This includes two requests that save the first target of the same priority at the same moment: the second one is refused and nothing of it is saved.

Each saved target writes one audit row with entity type `BREAKDOWN_SLA_TARGET`, the old and new values, and the user. The targets and their audit rows are saved together: if an audit row cannot be written, no target changes.

---

# Payout Account Endpoints

The RazorpayX account that a tenant pays its vendors from. A tenant has at most one.

**Auth:** `settings:manage` permission required for every route. The tenant comes from the token.

No answer holds the key secret or the full account number. The webhook secret is in the answer to `POST /payouts/account` only.

---

## GET /payouts/account

**Response:** `200 OK`

```json
{
  "connected": true,
  "id": "5b0f6d0e-3f0c-4a52-9c39-0f3c2a7f2f11",
  "keyId": "rzp_test_AbC123",
  "mode": "test",
  "accountLastFour": "0316",
  "testedAt": "2026-12-29T10:00:00Z",
  "webhookPath": "/payouts/webhook/razorpay/5b0f6d0e-3f0c-4a52-9c39-0f3c2a7f2f11",
  "serverAddresses": ["203.0.113.10"]
}
```

- Without an account: `{ "connected": false, "serverAddresses": [...] }`.
- `mode`: `test` or `live`, from the key id. No real money moves in test mode.
- `serverAddresses`: from the setting `PAYOUT_SERVER_ADDRESSES`. The tenant adds them to the allowlist of its RazorpayX account before it connects.

---

## POST /payouts/account

Connect an account. The keys are tried first, and nothing is stored when that fails. An earlier account is replaced.

**Request Body:**

```json
{ "keyId": "rzp_test_AbC123", "keySecret": "...", "accountNumber": "7878780080310316" }
```

- `keyId`: starts with `rzp_test_` or `rzp_live_`.
- `keySecret`: up to 255 characters, without spaces.
- `accountNumber`: 5 to 35 letters or digits.

**Response:** `201 Created` with the fields of `GET` and `webhookSecret`. Enter the secret and the webhook address in RazorpayX now: it is never shown again.

An `X-Idempotency-Key` does not bring this answer back. A repeated request connects again, with a new id and a new webhook secret, so only the newest answer counts.

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: a field is missing or malformed, or RazorpayX refused the account.
- `409` with `intlCode: "ERROR_PAYOUT_CONFLICT"`: the earlier account has an open payout, or another account was connected at the same time.
- `502` with `intlCode: "ERROR_GATEWAY"`: RazorpayX gave no clear answer. Try again.

---

## POST /payouts/account/test

Try the stored keys again. **Response:** `200 OK` with the fields of `GET` and the new `testedAt`.

**Errors:** `400` and `502` as above; the account stays connected and `testedAt` does not change. `404` with `intlCode: "ERROR_NOT_FOUND"`: no account is connected. `409` with `intlCode: "ERROR_PAYOUT_CONFLICT"`: the account was replaced during its test.

---

## DELETE /payouts/account

Remove the account and erase its key secret. **Response:** `204 No Content`.

**Errors:** `404`: no account is connected. `409` with `intlCode: "ERROR_PAYOUT_CONFLICT"`: the account has an open payout.

Connecting, testing and removing each write one audit row with entity type `PAYOUT_ACCOUNT`, the user, the key id and the last four digits. The change and its audit row are saved together. A change needs a user id in the token, or the answer is `401`.

---

# Vendor Bank Account Endpoints

The bank account that a vendor is paid to. New details take effect only after a second admin has confirmed them, so a tenant needs two admins.

**Auth:** `settings:manage` permission required for every route. The tenant comes from the token.

No answer holds the full account number.

---

## GET /masters/procurement/vendors/:vendorId/bank-accounts

**Response:** `200 OK`

```json
{
  "active": {
    "id": "0b7c1f0a-5a0e-4d57-9b1c-6a1f4f1f7a01",
    "holderName": "Shree Traders",
    "ifsc": "HDFC0001234",
    "status": "active",
    "accountLastFour": "5678",
    "enteredBy": "3f0c8a52-6a0e-4b53-9f1c-0d7f6f1b2a11",
    "decidedBy": "8d1e4c77-2b9a-4f06-8a35-5c2e9b7d4e22",
    "canConfirm": false
  },
  "pending": null
}
```

- `active`: the account in use, or `null`.
- `pending`: the account that waits for a second admin, or `null`. It has no `accountLastFour`.
- `canConfirm`: true when the account is pending and another admin entered it.

---

## POST /masters/procurement/vendors/:vendorId/bank-accounts

Enter new details. They are stored as pending, an earlier pending account becomes `rejected`, and the active one stays in use.

**Request Body:**

```json
{
  "holderName": "Shree Traders",
  "ifsc": "HDFC0001234",
  "accountNumber": "50100012345678",
  "accountNumberAgain": "50100012345678"
}
```

- `holderName`: 3 to 120 characters: letters `a` to `z`, digits, spaces and `’ - _ / ( ) .`, with a letter, a digit or a full stop at the end. A straight apostrophe is stored as `’`; any other name is refused.
- `ifsc`: four letters, a zero and six letters or digits. Stored in capitals.
- `accountNumber`: 5 to 35 letters or digits. `accountNumberAgain` must be the same.

**Response:** `201 Created` with the pending account.

---

## POST /masters/procurement/vendors/:vendorId/bank-accounts/:id/confirm

Make the pending account the active one. The earlier active one becomes `replaced`.

**Request Body:** `{ "accountLastFour": "5678" }`, typed from the vendor's paper.

**Response:** `200 OK` with the active account.

**Errors:** `400`: the digits are wrong. `403`: the same person entered the account.

---

## POST /masters/procurement/vendors/:vendorId/bank-accounts/:id/reject

Reject the pending account. The person who entered it may do this too. **Response:** `200 OK` with the rejected account.

**Errors of these routes:** `400` with `intlCode: "ERROR_VALIDATION"`: a field is missing or malformed. `401`: a change without a user id in the token. `404` with `intlCode: "ERROR_NOT_FOUND"`: the tenant has no such vendor, or the vendor no such account. `409` with `intlCode: "ERROR_PAYOUT_CONFLICT"`: the account is no longer pending.

Entering, confirming and rejecting each write one audit row with entity type `VENDOR_BANK_ACCOUNT`, the user and the id of the account. The row for confirming also has the last four digits. The change and its audit row are saved together.

---

# Breakdown Control Center Endpoints

**Auth:** `breakdown-control-center:read` permission required. The tenant and the sites a user may see come from the token; a `tenantId` parameter is ignored. A user without sites in the token sees all sites of the tenant.

---

## GET /breakdown-control-center/summary

The figures for the breakdowns reported in a period. Draft and cancelled breakdowns are left out. Reading it writes nothing.

**Query parameters**, all optional:

- `preset`: `today` (default), `yesterday`, `last_7_days`, `this_month` or `custom`. Days are calendar days in the tenant's time zone.
- `fromDate`, `toDate`: first and last day of a `custom` period, both included, as `YYYY-MM-DD`. Required for `custom`. At most 92 days, and not after today.
- `siteIds`, `assetIds`, `assetCategoryIds`, `breakdownReasonIds`, `technicianUserIds`, `priorities`, `statuses`: repeat the parameter for more values, up to 50 each. One matching value is enough for a filter; every filter that is set must match. A site the user may not see matches nothing. The technician of a breakdown is the person on its latest assignment.

**Response:** `200 OK` with a `BreakdownSummaryResponse`

```json
{
  "range": { "from": "2026-03-09T18:30:00.000Z", "to": "2026-03-10T18:30:00.000Z", "timeZone": "Asia/Kolkata" },
  "kpis": {
    "breakdownCount": 3,
    "totalDowntimeMinutes": 180.25,
    "averageDowntimeMinutes": 60.083333333333336,
    "meanTimeToRespondMinutes": 14.75,
    "meanTimeToRepairMinutes": 45.375,
    "openCount": 1,
    "resolvedCount": 2,
    "pastSlaCount": 2
  }
}
```

- `range`: `from` is included, `to` is not. `timeZone` is `UTC` when the tenant has no time zone, or one that does not exist.
- Minutes are not rounded. An average or mean is `null` when no breakdown counts towards it. An open breakdown's downtime runs to the server's current time.

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: a parameter is not valid, or the custom period is incomplete, reversed, too long or in the future. The message names the field.
- `403` with `intlCode: "ERROR_FORBIDDEN"`: the user lacks `breakdown-control-center:read`.

---

## GET /breakdown-control-center/filter-options

The values each filter can take, limited to the sites the user may see. Breakdown reasons are the tenant's whole list, deactivated ones included.

**Response:** `200 OK` with a `BreakdownFilterOptionsResponse`: `sites`, `assets`, `assetCategories`, `breakdownReasons` and `technicians` as lists of `{ "id", "name" }` ordered by name, and `priorities` and `statuses` as lists of values.

**Errors:**

- `403` with `intlCode: "ERROR_FORBIDDEN"`: the user lacks `breakdown-control-center:read`.

---

# AI Suggestion Decision Endpoints

**Auth:** any signed-in user of a tenant with the AI governance capability. Other tenants get `404` with `intlCode: "ERROR_CAPABILITY_DISABLED"`.

---

## POST /ai/suggestions/:id/approve

Approve a proposed suggestion. A `create_work_order` suggestion also creates its work order. When that fails, the suggestion goes back to `proposed`; load it again before deciding, because its version has changed.

**Request Body:**

```json
{ "decidedBy": "user-1", "reason": "Vibration confirmed on site", "expectedVersion": 1 }
```

- `expectedVersion`: required, 1 or more. The version the user last saw.
- `decidedBy`: required.
- `reason`: optional.

**Response:** `201 Created` with the suggestion; `version` is one higher.

**Errors:**

- `400` with `intlCode: "ERROR_VALIDATION"`: a required field is missing or not valid.
- `404` with `intlCode: "ERROR_NOT_FOUND"`: the tenant has no suggestion with this uuid.
- `409` with `intlCode: "ERROR_VERSION_CONFLICT"`: `expectedVersion` is not the stored version; the suggestion changed first. Nothing is saved.
- `500` with `intlCode: "ERROR_INTERNAL"`: `expectedVersion` is current, but the suggestion is already decided or has expired. These two cases have no error code of their own yet.

---

## POST /ai/suggestions/:id/reject

Reject a proposed suggestion. The request body, response and errors are those of approve, except that `reason` is required.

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

**Query:** `siteId` (uuid, optional). With a site, the figures count only that site's assets and work orders. The list of workers, `idleWorkers` and `slaWarnings` stay the tenant's, so `slaCompliance` does not hold for one site yet (#498).

**Errors:** `404 ERROR_NOT_FOUND` when the site does not exist in the tenant. `400 ERROR_VALIDATION` when `siteId` is not a uuid.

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
| `409` | `InsufficientStockError` | `ERROR_INSUFFICIENT_STOCK` | Fewer pieces of a part in stock than asked for |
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
