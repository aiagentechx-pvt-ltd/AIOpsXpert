# AIOpsXpert

Nx-style monorepo for the AIAgentechX intelligent maintenance and workforce orchestration platform.

## What is implemented

- Shared domain model for assets, work orders, task templates, runtime tasks, workforce sessions, assignment logs, audit, integrations, and edge events.
- Workflow engine for work-order creation, task generation from templates, dependency ordering, status transitions, optimistic version checks, progress, SLA alerts, and metrics.
- Assignment engine for skill filtering, active-session filtering, idle detection, load scoring, lowest-load assignment, critical preemption, and decision logging.
- Audit engine with trace fields and electronic signatures.
- Event bus abstraction with in-memory and Kafka-backed publishers.
- Integration layer with mapping, retry, connector registry, and inbound orchestration.
- TypeORM entities with `tenant_id`, soft deletes, and version columns where required.
- NestJS API shell backed by the shared engines.
- Next.js operations dashboard.

The React Native offline-first mobile app lives in its own repository —
[aiopsxpert-mobile](https://github.com/aiagentechx-pvt-ltd/aiopsxpert-mobile). It talks to this
backend over HTTP only and is built by its own CI, so mobile changes no longer trigger a backend
build (and vice versa).

## Prerequisites

- Node.js 20+
- PostgreSQL running and `DATABASE_URL` set in `.env` (copy `.env.example`)
- Redis running and `REDIS_URL` set in `.env`

## Commands

> **Note:** All commands run from the **monorepo root directory**.

### Install dependencies

```bash
npm install
```

### API (NestJS — port 3333)

```bash
# Development (ts-node, hot-reload)
npm run serve:api

# Production (requires build first)
npm run build
npm run start:api
```

### Web (Next.js — port 3001)

```bash
# Development
npm run serve:web

# Production (requires build first)
npm run build
npm run start:web
```

### Mobile (React Native 0.76)

The mobile app is a **separate repository**: [aiopsxpert-mobile](https://github.com/aiagentechx-pvt-ltd/aiopsxpert-mobile).
Clone it alongside this one and follow its README. Point it at a locally running API by setting the
dev endpoints in its `src/config/index.ts` (or forward the port with `adb reverse tcp:3333 tcp:3333`).

### Database migrations

```bash
npm run migration:run       # apply pending migrations
npm run migration:revert    # roll back last migration
npm run migration:create -- libs/database/src/migrations/MigrationName  # empty migration to write by hand
npm run migration:show      # list applied / pending
```

### Tests

```bash
npm test                    # all unit tests (parallel)
npm run test:integration:db # integration tests (requires live DB)
```

### Build

```bash
npm run build               # build API + Web + libs in parallel
```

### Unused code

```bash
npm run quality:knip        # find unused files, exports and dependencies
```

- New unused code fails the check: remove it or use it. If it is used in a way knip cannot see, such as a name in a string, record that in `knip.json` and give the reason in `tools/quality/check-knip.mjs`.
- An entry of `quality/knip-baseline.json` that is no longer unused also fails: the message says which line to remove or lower.

The baseline records what was unused when the check was added: a count of files, exports and types for each file, and the dependencies by name. It may only shrink, so never add to it. `knip.json` says what counts as used. Everything a library exports from its `index.ts` does, so an unused export there is not reported.

### Copied code

```bash
npm run quality:jscpd       # find blocks copied from one place to another
```

- New copied code fails the check, which names both places: use the original, or move the block to a place that both can import. A `jscpd:ignore` comment fails too.
- An entry of `quality/jscpd-baseline.json` that is no longer copied also fails: the message says which entry to remove or which count to lower. When you lower a count, also delete the `copies` lines of what you removed.

The baseline records what was copied when the check was added. For each file, `copiedTokens` counts the words and symbols in its copied lines, and `copies` says where they were at that time. Only `copiedTokens` is compared, so `copies` needs no update when lines move. A difference below `minTokens` in `.jscpd.json` passes, because reformatting the same code changes the count a little. The baseline may only shrink, so never add to it. `*.spec.ts` files and migrations are not checked. `tools/quality/check-jscpd.mjs` gives the reason for the settings in `.jscpd.json`.

### Quality baselines

```bash
npm run quality:baselines   # check that no baseline of the lint, unused code and copied code checks grew
```

[tools/quality/README.md](tools/quality/README.md) says how to shrink a baseline and what to do when you rename a file.

### Licences of the dependencies

```bash
npm run quality:licenses    # check that every dependency has a licence that quality/license-policy.json allows
```

Run it when you add or update a package. [tools/quality/README.md](tools/quality/README.md) says what to do when it fails.

### Lint

```bash
npm run lint                # lint all projects
npm run lint:hardcoded      # check for hardcoded tenant/user IDs
```

`npm install` also switches on a pre-commit hook (`.githooks/pre-commit`) that lints the staged files with the same rules, so a commit with a new lint error is refused. The `prepare` script that switches it on does nothing outside a git checkout (`|| exit 0`), so `npm ci` in the Docker builds still works. If a commit is refused with "There are suppressions left that do not occur anymore", you fixed a suppressed violation: run `npx eslint . --suppressions-location eslint-suppressions.json --prune-suppressions` and stage the updated file. Fix the code; do not skip the hook with `--no-verify`.

### Format

```bash
npm run format:check:changed   # name the changed files that Prettier would reformat
npm run format:changed         # format them (each whole file, not only your lines)
```

Both look only at files that differ from `origin/main`, so run `git fetch origin` first. Do not run Prettier on the whole repository: it would rewrite files your change does not touch.

### Seed sample data

```bash
npm run db:seed:compliance  # seed compliance/demo data
```

## Architecture rule

`apps/*` are delivery layers. Business behavior lives in `libs/*`.

All implementation work must follow the mandatory architecture and repository-boundary rules in `AGENTS.md` and the completion gate in `FEATURES.md`. In short: controllers and framework services orchestrate only; pure business rules live in domain/workflow/assignment/audit/integration libraries; domain repositories are interfaces; TypeORM and other infrastructure details stay behind adapter implementations.
