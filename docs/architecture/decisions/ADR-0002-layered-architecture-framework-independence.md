# ADR-0002 — Layered Architecture & Framework / ORM Independence

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision implemented since Sprint 0)
- **Scope:** Every line of code in the repository
- **Related:** [AGENTS.md](../../../AGENTS.md), [BACKEND_RULES.md](../../../BACKEND_RULES.md), [DATABASE_RULES.md](../../../DATABASE_RULES.md), [ADR-0001](ADR-0001-regulated-process-workflow.md), [ADR-0003](ADR-0003-repository-pattern.md)

---

## Context

MMS is a multi-decade product targeting regulated industries. Over its lifetime the system will outlive at least one web framework, at least one ORM, and likely the JVM/Node runtime choice. Decisions about framework and storage that look immutable today (NestJS, TypeORM, PostgreSQL, Kafka) must be reversible without rewriting business behaviour.

Without an explicit architecture boundary, business code accumulates `@Injectable()`, `@Entity()`, `Repository<T>`, `BadRequestException`, and `Request` imports until the framework is fused into the domain. At that point a framework migration becomes a full rewrite — a fate we have seen in several legacy CMMS / MES products this team has worked on.

## Decision

The codebase enforces a strict five-layer dependency flow:

```text
Layer 1 — DELIVERY (apps/api, apps/web, apps/mobile, apps/MobileNew)
  Controllers, middleware, guards, filters, interceptors, React components
  May import: NestJS, Express, TypeORM types (for DI wiring only), React

Layer 2 — APPLICATION (apps/api/modules/*/services)
  Application services orchestrate: load data → call engine → save → publish events
  May import: NestJS DI decorators, domain repository interfaces, business engines
  May NOT import: TypeORM, HTTP types, framework exception types

Layer 3 — BUSINESS ENGINES (libs/workflow, libs/assignment, libs/audit,
                            libs/billing, libs/integration, libs/notification,
                            libs/reporting, libs/inventory, libs/process-workflow,
                            libs/evidence, libs/esignature, libs/ai)
  Pure deterministic functions over domain types
  May import: libs/domain, libs/utils, libs/event-bus contracts (types only)
  May NOT import: NestJS, TypeORM, Express, HTTP, file system, Redis client,
                  Kafka client, database connection, fetch / axios

Layer 4 — DOMAIN (libs/domain, libs/api-contracts type definitions)
  Plain TS interfaces, enums, value objects, domain errors,
  repository interfaces, injection tokens (as Symbols)
  May import: libs/utils (only for truly generic helpers)
  May NOT import: anything else, including itself across module boundaries

Layer 5 — INFRASTRUCTURE (libs/database, libs/event-bus adapters,
                          libs/cache, libs/auth verifier, libs/feature-flags adapter)
  TypeORM entities + repository implementations, Kafka/Redis adapters,
  external client wrappers
  May import: libs/domain interfaces, infrastructure SDKs (TypeORM, kafkajs, ioredis)
  May NOT export: TypeORM entity types, Repository<T>, DeepPartial, query builders
                  to any non-infrastructure consumer
```

**Allowed dependency arrows:**

```text
Layer 1 → 2 → 3 → 4
Layer 5 → 4   (implements interfaces defined in domain)
Layer 1 → 5   (wires implementations via DI at module construction)
```

**Forbidden dependency arrows:**

```text
Layer 3 → Layer 1   (business cannot reach delivery)
Layer 3 → Layer 5   (business cannot reach infrastructure)
Layer 4 → ANY other layer
Layer 5 → Layer 1, 2, 3
```

**Cross-cutting integrations** (event bus, logger, cache, storage, secret manager, LLM provider) are accessed through interfaces in `libs/domain` or the owning business library. Concrete implementations live in `libs/database` or another adapter library and are bound via DI in `apps/api`.

## Alternatives considered

- **Single-layer Express app with TypeORM entities as domain objects.** Faster initial velocity, but every framework or ORM upgrade becomes a multi-week rewrite. Existing legacy CMMS products we surveyed all paid this cost.
- **Hexagonal architecture with full DTO boundary at every layer.** More boilerplate; we currently allow direct domain-type sharing between Layer 2 → 3 → 4 without DTO mapping, mapping only at delivery (API DTOs) and infrastructure (entity ↔ domain mappers).
- **Clean Architecture with explicit use-case classes.** We use lighter application services instead. Acceptable trade-off because business logic lives in engines, not application services — the use-case layer would be near-empty.

## Consequences

**Positive**
- NestJS replacement (e.g., Fastify, Hono, or a future runtime) requires rewriting only Layer 1 + adapter wiring.
- TypeORM replacement (e.g., Drizzle, Prisma, raw SQL) requires rewriting only `libs/database` adapters.
- Business engines are unit-testable without spinning up NestJS modules, a database, or any I/O. Sprint 6's `ContractCreditEngine` is the reference example.
- The domain model is independent of database schema, allowing schema evolution without domain model churn.

**Negative / Costs**
- Boilerplate: every persisted aggregate needs domain interface + entity + mapper + repository implementation.
- Engineers new to the codebase need to internalise the layer rules. Mitigated by [AGENTS.md](../../../AGENTS.md), [BACKEND_RULES.md](../../../BACKEND_RULES.md), and code review.
- Some "obvious" optimisations (returning a TypeORM entity directly from a controller) are forbidden even when convenient.

## Enforcement

- ESLint rule (planned): forbid imports from `@nestjs/*`, `typeorm`, `express`, `kafkajs`, `ioredis` inside `libs/{domain,workflow,assignment,audit,billing,integration,notification,reporting,inventory,process-workflow,evidence,esignature,ai,event-bus}` source paths.
- Code review checklist item in `AGENTS.md` requires a self-check before any task is reported complete.
- CI must fail if a `libs/database` mapper or entity type leaks into an application service signature.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised pre-existing architecture boundary as ADR. |
