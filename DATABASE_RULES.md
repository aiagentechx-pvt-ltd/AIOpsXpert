# 🗄️ AIOpsXpert Database & Persistence Rules

Every agent and engineer MUST read this file before writing any database-related code in `libs/database`, `libs/domain`, or repository implementations.

Also read: `AGENTS.md`, `SECURITY.md`, `ERROR_HANDLING.md`

---

# 🏗️ Architecture Layers

```text
libs/domain/        → Domain models (plain TS classes/interfaces) + repository interfaces
libs/database/      → TypeORM entities + TypeORM repository implementations + mappers
apps/api/           → NestJS modules that wire domain interfaces to TypeORM implementations via DI
```

## Dependency Direction (MANDATORY)

```text
✅ libs/database → imports from → libs/domain
❌ libs/domain → MUST NEVER import from → libs/database
❌ libs/domain → MUST NEVER import → TypeORM, NestJS, pg, or any infrastructure package
```

---

# 📦 Domain Models (`libs/domain`)

## Rules

1. **Domain models are plain TypeScript interfaces or classes.** No decorators, no ORM imports, no framework code.
2. **Every domain model must include `id` and `tenantId`.**
3. **Use domain-specific types** (`WorkOrderStatus`, `Priority`, `AssetType`) — never raw `string` for constrained values.
4. **Domain models represent business state**, not database rows. They may differ from the entity schema.
5. **No `null` for required fields.** Use `undefined` for optional fields in TypeScript, or explicit nullable types.

### Example Domain Model

```typescript
// libs/domain/src/models/work-order.model.ts
export interface WorkOrder {
  id: string;
  tenantId: string;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  assetIds: string[];
  siteId: string;
  createdBy: string;
  createdAt: Date;
  version: number;
  progressPercentage: number;
}
```

---

# 🔌 Repository Interfaces (`libs/domain`)

## Rules

1. **Every persistent entity must have a domain-specific repository interface** in `libs/domain`.
2. **Method names must describe domain intent** — `findActiveWorkOrders`, `listOverduePMs`, `findLowStockParts`. Avoid generic names like `findAll`, `findOne`, `save`.
3. **Every query method must accept `tenantId` as a parameter.** No exceptions. This enforces tenant isolation at the interface level.
4. **Return domain models**, not ORM entities.
5. **No ORM types in the interface** — no `Repository<T>`, `DeepPartial<T>`, `FindOptions`, `QueryBuilder`, `SelectQueryBuilder`.
6. **Pagination parameters** must use a domain-specific type:
   ```typescript
   export interface PaginationParams {
     page: number;
     limit: number;
     sortBy?: string;
     sortOrder?: 'asc' | 'desc';
   }

   export interface PaginatedResult<T> {
     items: T[];
     pagination: {
       page: number;
       limit: number;
       totalItems: number;
       totalPages: number;
     };
   }
   ```
7. **Define an injection token** for each repository to enable DI without framework coupling:
   ```typescript
   // libs/domain/src/tokens.ts
   export const WORK_ORDER_REPOSITORY = Symbol('WorkOrderRepository');
   export const ASSET_REPOSITORY = Symbol('AssetRepository');
   export const SPARE_PART_REPOSITORY = Symbol('SparePartRepository');
   ```

### Example Repository Interface

```typescript
// libs/domain/src/repositories/work-order.repository.ts
export interface WorkOrderRepository {
  create(tenantId: string, data: CreateWorkOrderData): Promise<WorkOrder>;
  findById(tenantId: string, id: string): Promise<WorkOrder | null>;
  findActive(tenantId: string, pagination: PaginationParams): Promise<PaginatedResult<WorkOrder>>;
  findByAsset(tenantId: string, assetId: string): Promise<WorkOrder[]>;
  findByStatus(tenantId: string, status: WorkOrderStatus): Promise<WorkOrder[]>;
  updateStatus(tenantId: string, id: string, status: WorkOrderStatus, version: number): Promise<WorkOrder>;
  save(tenantId: string, workOrder: WorkOrder): Promise<WorkOrder>;
}
```

---

# 🗃️ TypeORM Entities (`libs/database`)

## Rules

1. **Entities are infrastructure concerns.** They exist ONLY in `libs/database`. Never import an entity from domain or business code.
2. **Every entity extends one of the tenant base classes** in `libs/database/src/entities/base.entity.ts` (our own, not TypeORM's `BaseEntity`). They give every table `id`, `tenant_id` (indexed), `version`, `created_at`, `updated_at`, `deleted_at`, `is_deleted`, `created_by` and `updated_by`:
   - `BaseTenantEntity` for tables created by the baseline migration, whose timestamps have no time zone;
   - `BaseTenantTimestamptzEntity` for tables whose migrations store `timestamptz` timestamps and a `version` default of 1.

   Pick the one that matches the table as its migration created it; the schema drift test fails if the entity and the table disagree.

   `AuditJobRunEntity` extends neither: scheduler-level jobs belong to no tenant, so its `tenant_id` is nullable and unindexed, and TypeORM ignores a subclass's override of an inherited column. It declares the standard columns itself.
3. **Column naming:** Use `snake_case` for database columns (TypeORM `namingStrategy` or explicit `@Column({ name: 'column_name' })`).
4. **Table naming:** Use `snake_case` plural — `work_orders`, `spare_parts`, `automation_rules`.
5. **`tenant_id` column:** Every table MUST have a `tenant_id` column. It is always indexed.
6. **Indexes:** Add indexes for columns frequently used in WHERE clauses:
   - `tenant_id` (always)
   - `status` (on workflow entities)
   - `asset_id` (on work orders, tasks)
   - `site_id` (on assets, work orders)
   - Composite index `(tenant_id, status)` for list queries
   - Every index takes the name its migration gave it: `@Index('name', [...])`, with the migration's columns in the same order and its exact `where`. Leave an `@Index` unnamed only when the migration used TypeORM's generated `IDX_<hash>` name; otherwise the schema drift test fails. The tenant index the base classes declare is the one exception (#130).
   - When `@Index` cannot express the index (a descending column, or a GIN or other non-btree index), declare it by name only: `@Index('name', { synchronize: false })`, with a one-line comment giving the database definition. The migration owns that index; TypeORM neither creates it nor drops it.
7. **Soft delete:** Use `isDeleted` flag, never hard-delete data in production. Audit compliance (21 CFR Part 11, GMP) requires data immutability.
8. **Version column:** Entities that support optimistic concurrency must have a `@VersionColumn() version: number`.
9. **JSON columns:** Use `@Column({ type: 'jsonb' })` for PostgreSQL JSONB storage (conditions, configs, metadata). Define a TypeScript type for the JSON shape — never use `any`.
10. **Enums:** Store as strings in the database (`@Column({ type: 'varchar' })`), not integer ordinals. This prevents migration issues when enum values change.
11. **Relations:** Prefer explicit foreign key columns (`assetId: string`) over TypeORM `@ManyToOne` eager relations. Load related data explicitly when needed.
    - A non-eager, optional `@ManyToOne` is allowed next to the id column only to declare a foreign key the database already has: `@JoinColumn({ name, foreignKeyConstraintName })`, with the migration's exact constraint name and `onDelete`. Code keeps reading and writing the id column; nothing loads through the relation. Without the relation, the schema drift test reports the foreign key as missing.
    - Uniques also take the migration's exact name: `@Unique('name', [...])` when the migration created a UNIQUE constraint, and a class-level `@Index('name', [...], { unique: true, where })` when it created a unique index.

---

# 🔄 Mappers

## Rules

1. **Every repository implementation must have explicit mapper functions** between TypeORM entities and domain models:
   ```typescript
   // libs/database/src/mappers/work-order.mapper.ts
   export function toDomain(entity: WorkOrderEntity): WorkOrder { ... }
   export function toEntity(domain: WorkOrder): Partial<WorkOrderEntity> { ... }
   ```
2. **Mappers are the ONLY place** where entity types are converted to domain types.
3. **Never return raw entity objects** from repository methods — always map to domain models.
4. **Keep mappers pure** — no side effects, no async operations, no database calls.
5. **Test mappers** — ensure roundtrip consistency (`toDomain(toEntity(domain))` equals original).

---

# 🔁 Transactions

1. **Work that must be stored together runs inside `UnitOfWork.runInTransaction`.** Only repositories that make every read and write through `inUnitOfWork` (`libs/database/src/typeorm-unit-of-work.ts`) take part. The others save on their own connection and are not rolled back.
2. **Inside a repository method, a write and the read that explains its failure go in one `inUnitOfWork` call**, because calls after a failed one are refused. Use only the repository it hands over. Never nest calls: they would wait for each other forever.
3. **A failed call fails the whole unit of work**, even when the error is caught. This includes calls made by event listeners that the work sets off.
4. **Await every call inside the work.** A call that is not awaited and first waits for something else can be stored after the commit, on its own.

---

# 🏢 Tenant Isolation (Database Level)

## Mandatory Rules

1. **EVERY query must include `WHERE tenant_id = :tenantId`.** No exceptions.
2. **The `tenantId` comes from `TenantContext`** (extracted from JWT), never from the request body or URL.
3. **Repository implementations must enforce tenant filtering** — even if the caller "forgets", the repository must add the filter:
   ```typescript
   // ✅ CORRECT
   async findById(tenantId: string, id: string): Promise<WorkOrder | null> {
     const entity = await this.repo.findOne({ where: { id, tenantId, isDeleted: false } });
     return entity ? toDomain(entity) : null;
   }

   // ❌ WRONG — missing tenantId filter
   async findById(id: string): Promise<WorkOrder | null> {
     const entity = await this.repo.findOne({ where: { id } });
     return entity ? toDomain(entity) : null;
   }
   ```
4. **Cross-tenant queries are forbidden** in application services. Only admin/ops tooling may query across tenants, with explicit audit logging.
5. **Future:** Enable PostgreSQL Row-Level Security (RLS) as an additional safety net.

---

# 📝 Migrations

## Rules

1. **Use TypeORM migrations** for all schema changes. Never use `synchronize: true` in production.
2. **Migration naming:** `YYYYMMDDHHMMSS-descriptive-name.ts` — e.g., `20260508120000-add-spare-parts-table.ts`.
3. **Migrations must be idempotent** — running the same migration twice must not fail.
4. **Always include rollback** (`down()` method) for every migration.
5. **Test migrations** against a fresh database AND against the current production schema.
6. **Data migrations** (backfilling data) must be separate from schema migrations.
7. **Never alter existing migrations.** Create new migrations for changes.
8. **Large table alterations** must use non-blocking strategies (e.g., add column with default, then backfill, then set NOT NULL).

---

# 🔍 Query Performance

## Rules

1. **Use `SELECT` with specific columns** for large tables — avoid `SELECT *` in production queries.
2. **Pagination is mandatory** for all list queries. Default `limit: 20`, max `limit: 100`.
3. **Use indexes** for all columns in WHERE, ORDER BY, and JOIN conditions.
4. **Avoid N+1 queries.** When loading related data, use `LEFT JOIN` or batch loading.
5. **Query timeouts:** Set a per-query timeout of 10 seconds. Log slow queries (> 2 seconds).
6. **Connection pooling:** Use connection pooling (TypeORM default). Pool size: `10` for development, `50` for production.
7. **Read replicas (future):** Read-heavy queries (reports, dashboards) should be routed to read replicas.
8. **Bulk operations:** Use batch inserts/updates for operations on > 100 records.
9. **EXPLAIN ANALYZE:** For complex queries, verify the execution plan before shipping.

---

# 🧪 Database Testing

## Rules

1. **Unit tests for domain logic** must NOT use a database. Mock the repository interface.
2. **Integration tests for repositories** must use a real PostgreSQL test database (not SQLite — behavior differs).
3. **Each test suite runs migrations** on a clean schema, then truncates data between tests.
4. **Test data:** Use factory functions (see `TESTING_STRATEGY.md`) — never share mutable state between tests.
5. **Test tenant isolation:** Verify that queries for `tenant_A` never return data from `tenant_B`.

---

# 📊 Audit & Compliance Requirements

## Rules

1. **Soft delete only.** Never hard-delete records. Set `isDeleted = true` and `deletedAt = now()`.
2. **Version column** on mutable entities for optimistic concurrency control.
3. **Audit trail:** State changes on work orders, tasks, assignments, calibrations, and inspections must create an audit log record with: `userId`, `tenantId`, `action`, `entityType`, `entityId`, `previousState`, `newState`, `timestamp`, `requestId`.
4. **Electronic signatures** for approvals: store `signedBy`, `signedAt`, `signatureMeaning`, `signatureHash`. Require re-authentication before signing.
5. **Immutable audit records.** Once created, audit log entries cannot be updated or deleted.
6. **Data retention:** Audit logs retained for minimum 7 years (pharma GMP requirement). Configure per-tenant retention policies.

---

# ⚠️ Database Anti-Patterns

* ❌ `synchronize: true` in production — use migrations
* ❌ Missing `tenantId` filter in queries — security violation
* ❌ Returning TypeORM entities from repository methods — return domain models
* ❌ Business logic in repositories — repositories persist/retrieve only
* ❌ Hard deletes — use soft delete
* ❌ `SELECT *` on large tables — select specific columns
* ❌ Missing indexes on `tenantId`, `status`, `assetId` columns
* ❌ Storing enums as integers — store as strings
* ❌ ORM types in domain models (`Repository<T>`, `DeepPartial<T>`)
* ❌ Shared mutable test data between test suites
* ❌ Raw SQL in application services — use repository methods
* ❌ Missing `version` column on concurrency-sensitive entities
