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
- React Native offline-first mobile shell for QR task actions.

## Prerequisites

- Node.js 20+
- PostgreSQL running and `DATABASE_URL` set in `.env` (copy `.env.example`)
- Redis running and `REDIS_URL` set in `.env`
- Android SDK + ADB for mobile (physical device or emulator)

## Commands

> **Note:** Unless a specific directory is mentioned (e.g., `cd apps/MobileNew`), all commands should be run from the **monorepo root directory**.

### Install dependencies

```bash
# Monorepo root (API + Web + shared libs)
npm install

# Mobile (standalone project — has its own node_modules)
cd apps/MobileNew && npm install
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

### Mobile (React Native 0.76 — Android)

```bash
# 1. Connect Android device with USB debugging enabled

# 2. Forward ports from device to host machine
adb reverse tcp:8081 tcp:8081   # Metro bundler
adb reverse tcp:3333 tcp:3333   # API

# 3. Start Metro bundler (from apps/MobileNew)
cd apps/MobileNew
npm start
# or use the convenience script:
start-mobile.bat

# 4. Build and install APK (first time or after native dep changes)
cd apps/MobileNew/android
./gradlew app:installDebug

# 5. Launch the app on device
adb shell am start -n com.aiopsxpert/.MainActivity
```

> In dev mode the app connects to `http://localhost:3333` via the ADB reverse tunnel.
> Re-run `adb reverse` after reconnecting the device.

### Database migrations

```bash
npm run migration:run       # apply pending migrations
npm run migration:revert    # roll back last migration
npm run migration:generate -- --name=MigrationName  # generate from entity changes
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

### Lint

```bash
npm run lint                # lint all projects
npm run lint:hardcoded      # check for hardcoded tenant/user IDs
```

### Seed sample data

```bash
npm run db:seed:compliance  # seed compliance/demo data
```

## Architecture rule

`apps/*` are delivery layers. Business behavior lives in `libs/*`.

All implementation work must follow the mandatory architecture and repository-boundary rules in `AGENTS.md` and the completion gate in `FEATURES.md`. In short: controllers and framework services orchestrate only; pure business rules live in domain/workflow/assignment/audit/integration libraries; domain repositories are interfaces; TypeORM and other infrastructure details stay behind adapter implementations.
