# ADR-0003 — Repository Pattern With Domain-Specific Interfaces

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision)
- **Scope:** Every persistent aggregate or value type
- **Related:** [ADR-0002](ADR-0002-layered-architecture-framework-independence.md), [DATABASE_RULES.md](../../../DATABASE_RULES.md), [AGENTS.md](../../../AGENTS.md)

---

## Context

Persistence is the most common leakage point for framework / ORM concerns into business code. A naive approach — injecting `Repository<WorkOrder>` from TypeORM directly into application services — couples every service to TypeORM query semantics, `DeepPartial<T>` shapes, and entity-vs-domain confusion. A generic base repository (`findOne`, `save`, `find`) communicates nothing about domain intent and silently allows tenant-isolation violations.

## Decision

Every persistent aggregate or value type has **all five** of the following:

1. **Domain model or value type** in `libs/domain` — plain TypeScript interface or class. No decorators, no ORM imports, no framework code. Includes `id` and `tenantId` (when applicable).
2. **Domain-specific repository interface** in `libs/domain` — methods describe domain intent (`findActiveWorkOrders`, `listOverduePMs`, `findLowStockParts`, `saveInspection`). Generic names (`findOne`, `findAll`, `save`) are forbidden in business code; they may exist only as helpers behind the domain-specific implementation.
3. **Injection token** in `libs/domain/src/repository.tokens.ts` — `Symbol`-based, framework-agnostic (e.g., `export const WORK_ORDER_REPOSITORY = Symbol('WorkOrderRepository');`).
4. **TypeORM entity** in `libs/database/src/entities/` — `@Entity()`-decorated class matching the persistence schema. Entity shape may differ from domain shape.
5. **Repository implementation + mapper** in `libs/database/src/repositories/` — implements the domain interface, uses TypeORM internally, maps `Entity ↔ Domain` via explicit mapper functions.

### Mandatory contract for every repository method

- **First parameter is `tenantId: string`.** No exceptions. This enforces tenant isolation at the interface level — the type system refuses a query that forgot to filter by tenant.
- **Returns domain models, never ORM entities.**
- **No ORM types in the interface signature.** No `Repository<T>`, `DeepPartial<T>`, `FindOptions`, `QueryBuilder`, `SelectQueryBuilder`, `EntityManager`.
- **Pagination uses domain types** (`PaginationParams`, `PaginatedResult<T>` from `libs/domain`), never `FindManyOptions`.
- **No method named `save(entity)`** that accepts whatever-shape — use intent-named methods like `createWorkOrder(tenantId, data)`, `updateWorkOrderStatus(tenantId, id, status, version)`.

### Optimistic concurrency

Aggregates with concurrent-edit risk carry a `version: number` field. Repository update methods accept `expectedVersion`; mismatch throws `VersionConflictError` (pure domain error — see [ADR-0005](ADR-0005-error-handling.md)). Sprint 0 work-order writes are the reference.

### Aggregates vs. value types

- Aggregates (WorkOrder, Asset, Batch, LineClearanceRecord, Deviation, IpqaInspectionRecord, ServiceContract, etc.) get their own repository.
- Value types embedded in an aggregate (e.g., `InspectionItem` inside `Inspection`) do not get their own repository unless they have an independent lifecycle.

## Alternatives considered

- **Generic `Repository<T>` injected everywhere.** Faster, less code, communicates nothing about domain intent. Silently allows queries that forget `tenantId`. Couples every service to TypeORM. Rejected.
- **Active-record domain models** (domain object knows how to save itself). Forces domain code to import infrastructure. Rejected — violates ADR-0002.
- **CQRS with separate query model.** Over-engineering for current scale; mostly read-then-mutate patterns are well served by a single repository. The Sprint 7 `replayAggregate` utility is a partial-CQRS read path for audit, not a general split.

## Consequences

**Positive**
- Tenant isolation is enforced at the type level — every repository method takes `tenantId` as a parameter.
- Business engines can be unit-tested with in-memory implementations of the domain repository interface; no NestJS or TypeORM needed.
- Swapping TypeORM for another ORM means rewriting `libs/database` only; business code is unaffected.
- Domain intent is visible in repository method names — code review can spot missing methods (e.g., "we call `findById` then filter status — this should be a `findApprovedById` method").

**Negative / Costs**
- Each new aggregate is 5 artefacts: domain interface + token + entity + mapper + repository implementation. Templating reduces this to ~30 minutes per aggregate.
- Adding a new query (e.g., "find work orders overdue by N days") requires touching three files. Acceptable cost; the alternative is one-off TypeORM queries scattered through services.

## Enforcement

- ESLint rule: forbid `import { Repository } from 'typeorm'` in any file outside `libs/database/src/repositories/`.
- Code review checklist: every new repository method takes `tenantId` as first parameter.
- DI registration: repository interfaces are bound to TypeORM implementations in `apps/api` modules; never `new TypeOrmWorkOrderRepository()` inside an application service.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised pre-existing repository pattern as ADR. |
