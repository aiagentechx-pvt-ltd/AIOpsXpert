# Database Migrations

All schema changes for production must land here as versioned TypeORM migrations.
`synchronize` is permanently disabled in production — migrations are the only way the schema changes.

## Workflow

### 1. Migrations are hand-written and additive only

Never generate a migration from the TypeORM schema diff. The live schema and the entities
differ in ways the diff resolves by dropping and re-creating live columns, including the
regulated audit hash chain, so a generated migration can destroy production data.

- Create an empty migration and write its SQL by hand:

  ```bash
  npm run migration:create -- libs/database/src/migrations/AddYourChangeName
  ```

- Only add: new tables, new columns, new indexes, backfills. Never drop, rename or retype a live column.
- When an entity and the schema disagree, fix the entity to match the schema, not the other way round.
- A new `@Entity` class must be added to the `entities` list in `libs/database/src/data-source.ts`.
  `libs/database/src/schema-guard/entity-registration.spec.ts` fails when it is not. Classes still
  waiting for their task are listed in `schema-guard/entity-exemptions.ts`; remove an entry when its
  task registers the class, and add one only for a class whose registering task already exists.
- `libs/database/src/schema-guard/schema-drift.integration.ts` (run by `npm run test:integration:db`
  against a database built with `npm run migration:run`) compares the schema the migrations build with
  every entity. Known differences are listed in `schema-guard/schema-drift-baseline.txt`: a new
  difference fails the test, and a line for drift you fixed must be deleted. Never run those statements.
  Run it on plain Postgres: TimescaleDB hypertables add indexes the entities do not declare.

### 2. Kinds of hand-written migration

Tables and columns for new entities, enabling extensions, hypertables, RLS policies and data backfills.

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

## Rules

- **One migration per PR**, named for the change (`AddCalibrationCertificateGstin`, not `Update1`).
- **Never edit a merged migration.** Write a new one to fix it.
- **Test on staging first.** Every migration must survive `migration:run` → `migration:revert` → `migration:run` locally before merge.
- **Data migrations are idempotent.** Use `IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, etc.
- **Every migration is hand-written and additive**, including TimescaleDB, RLS and other Postgres-specific features.
