# 🧪 AIOpsXpert Testing Strategy

---

## Overview

This document defines the testing pyramid, tooling, conventions, and CI gate requirements for AIOpsXpert. Testing is mandatory for production readiness — especially in regulated pharma/manufacturing environments where GMP compliance demands documented verification.

---

# 🔺 Test Pyramid

```text
            ┌─────────┐
            │  E2E    │  ← 10% — Full system flows
            │  Tests  │     (API → DB → Events)
           ┌┴─────────┴┐
           │ Integration │ ← 20% — Adapter/boundary tests
           │   Tests    │    (Controllers, Repositories)
          ┌┴────────────┴┐
          │    Unit       │ ← 70% — Pure business logic
          │    Tests      │    (Engines, domain functions)
          └──────────────┘
```

---

# 🧰 Tooling

| Purpose | Tool | Location |
|---|---|---|
| Test runner | Vitest | `vitest.config.ts` |
| Type checking | `tsc --noEmit` | Per project `tsconfig` |
| Assertion | Vitest built-in (`expect`) | All test files |
| Mocking | Vitest built-in (`vi.fn()`) | Unit + integration tests |
| API testing | Supertest | Integration tests in `apps/api` |
| E2E browser | Playwright | `apps/web` (future) |
| Coverage | `vitest --coverage` | CI pipeline |
| Linting | ESLint + Prettier | All files |

---

# 📁 Test File Conventions

---

## Naming

```text
{module}.spec.ts        → Unit tests
{module}.integration.ts → Integration tests
{module}.e2e.ts         → End-to-end tests
```

## Location

Tests live **next to the code they test**:

```text
libs/workflow/src/
  ├── index.ts
  ├── workflow.engine.spec.ts        ← Unit test

libs/assignment/src/
  ├── index.ts
  ├── assignment.engine.spec.ts      ← Unit test

apps/api/src/modules/assets/
  ├── asset.controller.ts
  ├── asset.service.ts
  ├── asset.service.spec.ts          ← Unit test
  ├── asset.controller.integration.ts ← Integration test (future)
```

---

# 🧩 What to Test at Each Level

---

## Unit Tests (Pure Business Logic)

**Target:** `libs/workflow`, `libs/assignment`, `libs/audit`, `libs/integration`, `libs/auth`, `libs/utils`

**Rule:** These tests must NEVER import NestJS, TypeORM, or any framework code.

| Engine | What to Test |
|---|---|
| `WorkflowEngine` | State transitions (valid + invalid), version conflicts, progress calculation, SLA alerts, history creation, task generation, dependency sorting, circular dependency detection |
| `AssignmentEngine` | Load score calculation, idle detection, eligible worker filtering, cross-skill allowance, preemption logic, decision logging |
| `AuditEngine` | Audit log recording, electronic signature creation, signature meaning validation |
| `IntegrationOrchestrator` | Inbound handling, mapping application, retry behavior, inactive integration rejection |
| `MappingEngine` | Path traversal, transformation rules (uppercase, lowercase, literal, number) |
| `RetryEngine` | Retry count, exponential backoff, max retries exceeded |
| `ConnectorRegistry` | Registration, resolution, missing connector error |
| Auth functions | `buildPrincipal`, `can()`, role-permission mapping |

### Example Unit Test Pattern

```typescript
const TEST_TENANT_ID = '3f8a1c52-7d4e-4b6a-9c21-5e0d8f7a6b34';
const TEST_USER_ID = 'a6d2e9b7-15c3-4f08-8e4d-2b9c7f31d650';

describe('WorkflowEngine', () => {
  const clock = () => new Date('2026-05-01T10:00:00Z');
  const engine = new WorkflowEngine(clock);

  it('should create a work order with version 1', () => {
    const result = engine.createWorkOrder({
      tenantId: TEST_TENANT_ID,
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      createdBy: TEST_USER_ID
    });

    expect(result.workOrder.version).toBe(1);
    expect(result.workOrder.status).toBe(WorkOrderStatus.Created);
  });

  it('should reject invalid transitions', () => {
    const completedTask = { ...baseTask, status: WoTaskStatus.Completed };
    expect(() => engine.startTask(completedTask, context)).toThrow(InvalidTransitionError);
  });
});
```

---

## Integration Tests (Adapter Boundaries)

**Target:** `apps/api` controllers + services, `libs/database` repositories

**What these test:** The wiring between layers — does the controller correctly call the service, does the repository correctly persist and retrieve.

| Component | What to Test |
|---|---|
| Controllers | HTTP method routing, request body parsing, BaseResponse wrapping, error status codes |
| Services | Orchestration flow (calls engine → calls repo → publishes event) |
| Repositories | CRUD operations against a real or in-memory database |

### Integration Test Pattern (Controller)

```typescript
describe('WorkOrderController (integration)', () => {
  it('should return 201 with BaseResponse on create', async () => {
    const response = await request(app.getHttpServer())
      .post('/work-orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'breakdown', priority: 'high' })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.workOrder.id).toBeDefined();
  });
});
```

---

## End-to-End Tests (Full System)

**Target:** Complete user flows across API, database, and event bus

| Flow | What to Test |
|---|---|
| Work Order Lifecycle | Create WO → Generate Tasks → Assign → Start → Complete → Approve |
| Assignment Flow | Create WO → Generate Tasks → Auto-assign → Verify worker selection |
| Reassignment Flow | Assign → Unable to fix → Reassign → Verify new worker + reassignment count |
| SLA Breach | Create WO → Start Task → Wait → Verify SLA alert at 70%, 90%, 100% |
| Inspection | Create WO → Create Inspection → Verify items persisted |
| QR Scan | Create WO → Assign → Scan QR → Verify available actions |
| Integration | Receive inbound event → Mapping → Work order created |

---

# 📊 Coverage Requirements

---

| Layer | Minimum Coverage | Target Coverage |
|---|---|---|
| `libs/workflow` | 90% | 95% |
| `libs/assignment` | 90% | 95% |
| `libs/audit` | 85% | 90% |
| `libs/integration` | 85% | 90% |
| `libs/auth` | 85% | 90% |
| `libs/domain` | 80% (functions only) | 90% |
| `apps/api` services | 75% | 85% |
| `apps/api` controllers | 70% | 80% |
| `libs/database` repos | 70% | 80% |

## CI Gate

The CI pipeline fails if:

- Any test fails
- Coverage drops below minimum threshold
- Type checking fails
- Lint errors exist
- Another check of the local gate fails (see `AGENTS.md`), or a dependency has a licence that `quality/license-policy.json` does not allow

---

# 🧪 Test Data Management

---

## Rules

1. **Each test creates its own data** — no shared mutable state between tests
2. **Use factory functions** for creating test fixtures:
   ```typescript
   function createTestWorkOrder(overrides?: Partial<WorkOrder>): WorkOrder {
     return {
       id: createId(),
       tenantId: TEST_TENANT_ID,
       type: WorkOrderType.Breakdown,
       priority: WorkOrderPriority.Medium,
       status: WorkOrderStatus.Created,
       ...overrides
     };
   }
   ```
3. **Use deterministic clocks** in business engine tests (`clock = () => fixedDate`)
4. **Database integration tests** use a test database that is migrated and truncated per suite
5. **Never use production data** in tests

## Test Fixtures Location

```text
libs/domain/src/test-fixtures/       ← Shared domain test factories
apps/api/src/test-fixtures/          ← API-specific test helpers
```

---

# 🔄 Running Tests

---

## Commands

```bash
# Run all tests
npm run test

# Run tests for a specific project
npx nx test workflow
npx nx test assignment
npx nx test api

# Run tests with coverage
npx nx test workflow --coverage

# Run only unit tests
npx vitest run libs/workflow libs/assignment libs/audit

# Run integration tests
npx vitest run apps/api --testPathPattern="integration"

# Run E2E tests
npx vitest run apps/api --testPathPattern="e2e"

# Watch mode (development)
npx vitest watch libs/workflow
```

---

# 📋 GMP Validation Testing

---

For pharma/GMP compliance, tests serve as **documented evidence of system validation**.

## IQ (Installation Qualification)

- Verify all dependencies install correctly
- Verify database migrations run successfully
- Verify environment variables are validated at startup
- Verify health check endpoints respond correctly

## OQ (Operational Qualification)

- Verify all work order lifecycle transitions
- Verify assignment engine selects correct workers
- Verify SLA alerts fire at correct thresholds
- Verify audit trails are created for all state changes
- Verify electronic signatures require re-authentication

## PQ (Performance Qualification)

- Verify system handles expected concurrent user load
- Verify response times are within SLA (p99 < 2s)
- Verify event bus processes messages within 5 seconds
- Verify database query performance with production data volume

---

# ⚠️ Anti-Patterns

* ❌ Testing implementation details (private methods, internal state)
* ❌ Tests that depend on execution order
* ❌ Tests that require network access to external services
* ❌ Tests that use `setTimeout` / real timers (use deterministic clocks)
* ❌ Tests that test framework behavior instead of business behavior
* ❌ Snapshot tests for API responses (too brittle)
