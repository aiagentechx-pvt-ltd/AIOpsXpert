# 🔧 AIOpsXpert Backend Rules

Every agent and engineer MUST read this file before writing any backend code in `apps/api`, `libs/workflow`, `libs/assignment`, `libs/audit`, `libs/integration`, `libs/event-bus`, or any business library.

Also read: `AGENTS.md`, `API_SPEC.md`, `ERROR_HANDLING.md`, `SECURITY.md`, `TESTING_STRATEGY.md`, `DATABASE_RULES.md`

---

# 🏗️ Layer Architecture

```text
Layer 1: DELIVERY (apps/api)
  Controllers → receive HTTP requests, validate input, call services, return BaseResponse
  Middleware → TenantContext extraction, request ID, logging
  Guards → JWT validation, permission checks (using libs/auth)
  Filters → Global exception filter (domain errors → HTTP status codes)
  Interceptors → Response wrapping in BaseResponse

Layer 2: APPLICATION (apps/api/modules/*/services)
  Services → orchestrate only: load data → call engine → save result → publish events
  NO business rules, NO state transitions, NO assignment logic

Layer 3: BUSINESS (libs/workflow, libs/assignment, libs/audit, libs/integration, libs/notification, libs/reporting, libs/inventory)
  Pure engines → deterministic business logic, domain operations
  NO framework imports, NO ORM imports, NO HTTP, NO database

Layer 4: DOMAIN (libs/domain)
  Models → plain TS interfaces/types
  Repository interfaces → define persistence contracts
  Value objects → enums, constants, domain errors
  NO implementation code, NO framework code

Layer 5: INFRASTRUCTURE (libs/database, libs/event-bus adapters)
  TypeORM implementations → implement domain repository interfaces
  Event bus adapters → Kafka, Redis, in-memory implementations
  Mappers → entity ↔ domain model conversion
```

## Dependency Flow (MANDATORY)

```text
✅ Layer 1 → Layer 2 → Layer 3 → Layer 4
✅ Layer 5 → Layer 4 (implements interfaces)
✅ Layer 1 → Layer 5 (wires implementations via DI)

❌ Layer 3 → Layer 1 (business cannot import delivery)
❌ Layer 3 → Layer 5 (business cannot import infrastructure)
❌ Layer 4 → ANY other layer (domain depends on nothing)
```

---

# 📡 Controller Rules

## Rules

1. **Controllers do FOUR things only:**
   - Accept and validate HTTP input (body, params, query)
   - Extract `TenantContext` from the request
   - Call an application service method
   - Return the result (interceptor wraps in `BaseResponse`)

2. **No business logic in controllers.** Zero. None. Not even simple if-else conditions:
   ```typescript
   // ❌ WRONG — business logic in controller
   @Post(':id/complete')
   async complete(@Param('id') id: string, @Body() dto: CompleteDto) {
     const task = await this.service.findById(id);
     if (task.status !== 'in_progress') throw new BadRequestException('Cannot complete');
     return this.service.complete(id, dto);
   }

   // ✅ CORRECT — controller delegates entirely
   @Post(':id/complete')
   async complete(@Param('id') id: string, @Body() dto: CompleteDto, @Req() req: Request) {
     const ctx = req.tenantContext;
     return this.service.completeTask(ctx.tenantId, id, dto);
   }
   ```

3. **No NestJS exception types in controllers.** Don't throw `BadRequestException`, `NotFoundException`, etc. Let domain errors propagate to the global exception filter.

4. **Input validation:** Use `class-validator` decorators on DTOs (from `libs/api-contracts`). The validation pipe runs before the controller method.

5. **One controller per feature module.** Don't mix work order and task endpoints in the same controller.

6. **Route structure:**
   ```
   /api/v1/{resource}           → GET (list), POST (create)
   /api/v1/{resource}/:id       → GET (detail), PATCH (update), DELETE (soft delete)
   /api/v1/{resource}/:id/{action} → POST (state transitions: approve, complete, assign)
   ```

---

# 🔧 Application Service Rules

## Rules

1. **Services orchestrate only.** The pattern is always:
   ```
   Load data → Call engine → Save result → Publish event → Return result
   ```

2. **No business rules in services.** If you find yourself writing `if (status === 'completed')` in a service, move it to a business engine.

3. **Services receive `tenantId` from controller** (via `TenantContext`), pass it to every repository call.

4. **Error handling:** Services do NOT catch domain errors. Let them propagate to the global exception filter:
   ```typescript
   // ❌ WRONG — catching and re-wrapping domain errors
   async completeTask(tenantId: string, taskId: string, dto: CompleteDto) {
     try {
       const task = await this.taskRepo.findById(tenantId, taskId);
       const result = this.workflowEngine.completeTask(task, dto);
       await this.taskRepo.save(tenantId, result);
     } catch (e) {
       if (e instanceof InvalidTransitionError) {
         throw new BadRequestException(e.message); // ❌ NO
       }
     }
   }

   // ✅ CORRECT — let errors propagate
   async completeTask(tenantId: string, taskId: string, dto: CompleteDto) {
     const task = await this.taskRepo.findById(tenantId, taskId);
     if (!task) throw new NotFoundError('WoTask', taskId); // domain error
     const result = this.workflowEngine.completeTask(task, dto);
     await this.taskRepo.save(tenantId, result);
     await this.eventBus.publish({ type: 'task.completed', payload: result });
     return result;
   }
   ```

5. **Inject dependencies via tokens:**
   ```typescript
   constructor(
     @Inject(WORK_ORDER_REPOSITORY) private readonly woRepo: WorkOrderRepository,
     @Inject(WORKFLOW_ENGINE) private readonly engine: WorkflowEngine,
     @Inject(EVENT_BUS) private readonly eventBus: EventBus,
   ) {}
   ```

6. **Audit logging:** All state-changing operations must create an audit log entry via `AuditEngine` or event bus.

---

# 📋 API Contract Rules (`libs/api-contracts`)

## Rules

1. **Every endpoint has three DTO types:** `Create{Entity}Dto` (request body), `Update{Entity}Dto` (partial request body), `{Entity}ResponseDto` (response shape).

2. **DTOs live in `libs/api-contracts`**, NOT in controller files.

3. **DTOs are flat, serializable types.** No methods, no getters, no domain logic.

4. **Validation decorators** (`class-validator`) go on request DTOs:
   ```typescript
   // libs/api-contracts/src/work-order/create-work-order.dto.ts
   export class CreateWorkOrderDto {
     @IsEnum(WorkOrderType)
     type: WorkOrderType;

     @IsEnum(WorkOrderPriority)
     priority: WorkOrderPriority;

     @IsArray()
     @IsString({ each: true })
     assetIds: string[];

     @IsOptional()
     @IsString()
     siteId?: string;
   }
   ```

5. **Response DTOs must match `BaseResponse<T>` shape** from the interceptor. Controllers return the inner `data` — the interceptor wraps it.

6. **`intlCode`** is attached by the interceptor (success) or exception filter (error). Controllers do not set it manually.

7. **Pagination:** List endpoints return `PaginatedResult<T>` (defined in `libs/domain`).

8. **Date format:** All dates in ISO 8601 UTC (`2026-05-08T10:00:00Z`).

9. **ID format:** The id of a stored row is a plain uuid, unless the migration of its table defines another key. Make it with `createId()` from `@aiopsxpert/utils`, never with a prefix: a `uuid` column refuses the id that `createId('<prefix>')` returns. Only an event on the event bus has a prefixed id (`createId('evt')`), because the bus does not store it in a `uuid` column. If you store an event in a table, give the row its own `createId()`.

10. **Enum values:** Use `snake_case` strings — `in_progress`, `breakdown`, `high`. Never use integers or mixed case.

---

# ⚙️ Business Engine Rules (`libs/workflow`, `libs/assignment`, etc.)

## Rules

1. **Pure TypeScript.** No imports from NestJS, TypeORM, Express, Kafka, Redis, or any framework/infrastructure package.

2. **Pure functions preferred.** Engines take input, return output. No side effects (no DB calls, no HTTP, no file system).

3. **Deterministic.** Same input always produces same output. Inject time via a `clock` function:
   ```typescript
   export class WorkflowEngine {
     constructor(private readonly clock: () => Date = () => new Date()) {}
   }
   ```

4. **Throw domain errors.** Engines throw `VersionConflictError`, `InvalidTransitionError`, `NoEligibleWorkerError`, etc. These are plain `Error` subclasses in the same library, or in `libs/domain` when `libs/database` throws them too (`VersionConflictError`) — no framework exception types:
   ```typescript
   // libs/workflow/src/errors.ts
   export class InvalidTransitionError extends Error {
     constructor(entity: string, from: string, to: string) {
       super(`Cannot transition ${entity} from ${from} to ${to}`);
       this.name = 'InvalidTransitionError';
     }
   }
   ```

5. **Testable without mocks.** Engines accept data as parameters, not injected services. If an engine needs data, the application service loads it and passes it in.

6. **State machines for lifecycle entities.** Define valid transitions explicitly:
   ```typescript
   const VALID_TRANSITIONS: Record<WoTaskStatus, WoTaskStatus[]> = {
     [WoTaskStatus.Created]: [WoTaskStatus.Assigned],
     [WoTaskStatus.Assigned]: [WoTaskStatus.InProgress, WoTaskStatus.Reassigned],
     [WoTaskStatus.InProgress]: [WoTaskStatus.Completed, WoTaskStatus.Reassigned],
     [WoTaskStatus.Completed]: [],
     [WoTaskStatus.Reassigned]: [WoTaskStatus.Assigned],
   };
   ```

7. **Version checks for concurrency.** Any update to a versioned entity must verify `expectedVersion === currentVersion`.

---

# 📨 Event Bus Rules (`libs/event-bus`)

## Rules

1. **Event bus interface is in `libs/domain` or `libs/event-bus`.** Never import Kafka/Redis types in business code.
2. **Event types are domain events** — `work_order.created`, `task.assigned`, `sla.breached`, `spare_part.low_stock`.
3. **Event payload** must be serializable JSON. No circular references, no Date objects (use ISO strings).
4. **Events are published by application services** after successful persistence (not by engines or repositories).
5. **Events carry the minimum data needed** — include IDs and changed fields, not entire entities.
6. **Event versioning:** Include `eventVersion` field for schema evolution.
7. **In-memory bus for development**, Kafka for production. Swap via DI token.
8. **Event subscribers** are registered in `apps/api` modules. They call application services or engines — never directly modify the database.

---

# 🏥 Health & Observability

## Rules

1. **Health endpoint** at `GET /health` — returns service status, database connectivity, event bus status.
2. **Readiness endpoint** at `GET /health/ready` — returns `200` only when all dependencies are connected.
3. **Structured JSON logging** for all log output:
   ```json
   {
     "level": "info",
     "timestamp": "2026-05-08T10:00:00Z",
     "requestId": "d41c8e6a-3b7f-4925-a0c8-7f5e2d9b1a43",
     "correlationId": "corr_xyz",
     "traceId": "trace_def",
     "tenantId": "3f8a1c52-7d4e-4b6a-9c21-5e0d8f7a6b34",
     "userId": "a6d2e9b7-15c3-4f08-8e4d-2b9c7f31d650",
     "service": "aiopsxpert-api",
     "message": "Work order created",
     "data": { "workOrderId": "5c7e0b1f-94a2-4d63-b8f5-e1a63c2d7098" }
   }
   ```
4. **Request duration logging** — log start and end of every request with duration in ms.
5. **Slow query logging** — log queries taking > 2 seconds.
6. **Error logging** — follows the format in `ERROR_HANDLING.md`. Include full stack trace server-side, never in response.

---

# 🔁 Module Organization (`apps/api`)

## Rules

1. **One module per feature domain:**
   ```
   apps/api/src/modules/
     assets/         → AssetController, AssetService, asset.module.ts
     calibration/    → CalibrationController, CalibrationService, calibration.module.ts
     dashboard/      → DashboardController, DashboardService, dashboard.module.ts
     inspections/    → InspectionController, InspectionService, inspection.module.ts
     inventory/      → InventoryController, InventoryService, inventory.module.ts
     notifications/  → NotificationController, NotificationService, notification.module.ts
     procedures/     → ProcedureController, ProcedureService, procedure.module.ts
     reports/        → ReportController, ReportService, report.module.ts
     sites/          → SiteController, SiteService, site.module.ts
     vendors/        → VendorController, VendorService, vendor.module.ts
     work-orders/    → WorkOrderController, WorkOrderService, work-order.module.ts
     work-requests/  → WorkRequestController, WorkRequestService, work-request.module.ts
     workforce/      → WorkforceController, WorkforceService, workforce.module.ts
     automations/    → AutomationController, AutomationService, automation.module.ts
     public-api/     → PublicApiController, public-api.module.ts (external consumers)
   ```

2. **Each module file registers:** controller, service, and repository provider (via DI token).

3. **Shared concerns** (middleware, guards, filters, interceptors) go in `apps/api/src/common/`.

4. **Module imports:** A module may import other modules for cross-feature data access. Prefer service-to-service calls over direct repository access across modules.

---

# ⚠️ Backend Anti-Patterns

* ❌ Business logic in controllers — controllers delegate only
* ❌ Business logic in repositories — repositories persist/retrieve only
* ❌ Catching domain errors in services — let them propagate to the exception filter
* ❌ Throwing NestJS exceptions (`BadRequestException`, etc.) from business libraries
* ❌ Importing TypeORM, NestJS, Express in `libs/domain`, `libs/workflow`, `libs/assignment`
* ❌ Using `new WorkflowEngine()` in services — use DI tokens
* ❌ Missing `tenantId` in service method parameters
* ❌ Publishing events before data is persisted — persist first, then publish
* ❌ Hardcoded `tenant_demo` in any code — use `TenantContext`
* ❌ Generic repository methods (`findAll`, `findOne`) in business code — use domain-specific methods
* ❌ `console.log` — use structured logger
* ❌ Missing `requestId` in log entries
* ❌ Mixing multiple feature domains in a single controller
