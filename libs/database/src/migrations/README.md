# Database Migrations

All schema changes for production must land here as versioned TypeORM migrations.
`synchronize` is permanently disabled in production — migrations are the only way the schema changes.

## Workflow

### 1. Generate a migration from entity changes

After editing any `*.entity.ts` file under `libs/database/src/entities/`, generate a migration:

```bash
DATABASE_URL=postgres://user:pass@localhost:5432/mms_dev \
  npm run migration:generate -- libs/database/src/migrations/AddYourChangeName
```

This connects to the dev database, diffs the current schema against the entities, and emits a `<timestamp>-AddYourChangeName.ts` file.

### 2. Create a hand-written migration (data backfill, RLS, hypertables, etc.)

```bash
npm run migration:create -- libs/database/src/migrations/EnableTimescaleHypertable
```

Use this for migrations TypeORM can't auto-generate: enabling extensions, creating hypertables, RLS policies, data backfills.

### 3. Run migrations

```bash
DATABASE_URL=postgres://... npm run migration:run
```

CI runs this automatically against staging before promoting to production.

### 4. Revert the most recent migration (local dev only)

```bash
npm run migration:revert
```

Never run `migration:revert` against production — write a forward migration instead.

### 5. Inspect migration state

```bash
npm run migration:show
```

## First-time setup

On a fresh checkout there are no migration files yet — they are generated against your local Postgres.

To create the initial schema migration:

1. Start Postgres (`docker compose up -d postgres`).
2. Create an empty database: `createdb mms_dev`.
3. `DATABASE_URL=... npm run migration:generate -- libs/database/src/migrations/InitialSchema`.
4. Commit the generated file.

After that, every subsequent entity change follows the workflow above.

## Rules

- **One migration per PR**, named for the change (`AddCalibrationCertificateGstin`, not `Update1`).
- **Never edit a merged migration.** Write a new one to fix it.
- **Test on staging first.** Every migration must survive `migration:run` → `migration:revert` → `migration:run` locally before merge.
- **Data migrations are idempotent.** Use `IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, etc.
- **TimescaleDB, RLS, and other Postgres-specific features are hand-written**, not generated.
