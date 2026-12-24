# 🚀 AIOpsXpert Deployment Specification

---

## Overview

This document defines infrastructure requirements, environment configuration, database migration strategy, CI/CD pipeline, and operational procedures for deploying AIOpsXpert to production.

---

# 🏗️ Infrastructure Requirements

---

## Core Services

| Service | Version | Purpose | HA Requirement |
|---|---|---|---|
| PostgreSQL | 15+ | Primary database | Primary + replica |
| Redis | 7+ | Distributed locks (Redlock), caching, sessions | 3-node cluster |
| Apache Kafka | 3.5+ | Event bus | 3-broker cluster |
| Node.js | 20 LTS | API runtime | 2+ instances behind load balancer |
| Next.js | 15.5+ | Web dashboard | 2+ instances or edge deployment |

## Optional Services

| Service | Purpose | When Needed |
|---|---|---|
| Elasticsearch | Integration log search, audit log search | When log volume exceeds 1M events/month |
| S3 / Blob Storage | File attachments, export storage | When inspection photos/documents are needed |
| SMTP / SendGrid | Email notifications | When email alerts are enabled |
| APM (Datadog/New Relic) | Application performance monitoring | Production environments |

---

# 🔧 Environment Configuration

---

## Environment Files

```text
.env              # Local development defaults (gitignored)
.env.example      # Template with all required variables (committed)
```

## Required Environment Variables

### Application

| Variable | Example | Description |
|---|---|---|
| `NODE_ENV` | `production` | Runtime environment |
| `PORT` | `3333` | API server port |
| `API_PREFIX` | `/api/v1` | API route prefix |
| `CORS_ORIGINS` | `https://aiopsxpert.aiagentechx.com` | Allowed CORS origins |
| `LOG_LEVEL` | `info` | Logging level (debug, info, warn, error) |
| `LOG_FORMAT` | `json` | Log format (json for prod, pretty for dev) |

### Database

| Variable | Example | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://user:pass@host:5432/mms` | PostgreSQL connection string |
| `DATABASE_SSL` | `true` | Enable SSL for database connections |
| `DATABASE_POOL_MIN` | `5` | Minimum connection pool size |
| `DATABASE_POOL_MAX` | `20` | Maximum connection pool size |

### Authentication

| Variable | Example | Description |
|---|---|---|
| `JWT_PRIVATE_KEY` | (from secrets manager) | RS256 private key for JWT signing |
| `JWT_PUBLIC_KEY` | (from secrets manager) | RS256 public key for JWT verification |
| `JWT_ACCESS_TTL` | `900` | Access token TTL in seconds |
| `JWT_REFRESH_TTL` | `604800` | Refresh token TTL in seconds |

### Kafka

| Variable | Example | Description |
|---|---|---|
| `KAFKA_BROKERS` | `broker1:9092,broker2:9092` | Kafka broker addresses |
| `KAFKA_CLIENT_ID` | `aiopsxpert` | Kafka client identifier |
| `KAFKA_GROUP_ID` | `mms-consumer-group` | Consumer group ID |
| `KAFKA_SSL` | `true` | Enable SSL for Kafka |

### Redis

| Variable | Example | Description |
|---|---|---|
| `REDIS_URL` | `redis://host:6379` | Redis connection string |
| `REDIS_PASSWORD` | (from secrets manager) | Redis password |

### External Integrations

| Variable | Example | Description |
|---|---|---|
| `SAML_IDP_URL` | `https://idp.customer.com/saml` | SAML IdP URL |
| `SAML_CERTIFICATE` | (from secrets manager) | IdP certificate |

---

# 🗄️ Database Migration Strategy

---

## Tools

- TypeORM migrations for schema changes
- Migrations stored in `libs/database/src/migrations/`

## Rules

1. **Every schema change requires a migration** — never modify the database manually
2. **Migrations must be idempotent** — running them twice must not fail
3. **Migrations must be backward-compatible** — the old code must work with the new schema during rolling deploys
4. **Destructive migrations (drop column, drop table) require a 2-phase approach:**
   - Phase 1: Deploy code that no longer reads the column
   - Phase 2: Deploy migration that drops the column
5. **All migrations must be reviewed** before merge

## Migration Naming Convention

```text
{timestamp}-{description}.ts
Example: 1714550400000-add-work-order-sla-deadline.ts
```

## Running Migrations

```bash
# Create an empty migration and write it by hand (never generate one from the schema diff;
# see libs/database/src/migrations/README.md)
npm run migration:create -- libs/database/src/migrations/AddSlaDeadline

# Run pending migrations
npx typeorm migration:run -d libs/database/src/data-source.ts

# Revert last migration
npx typeorm migration:revert -d libs/database/src/data-source.ts
```

---

# 🔄 CI/CD Pipeline

---

## Pipeline Stages

```text
1. Lint       → ESLint + Prettier checks
2. Type Check → tsc --noEmit for all projects
3. Test       → nx run-many -t test --parallel=3
4. Build      → nx run-many -t build --parallel=3
5. Docker     → Build container images
6. Migrate    → Run database migrations (staging/prod)
7. Deploy     → Rolling deployment to target environment
8. Smoke      → Run smoke tests against deployed environment
9. Notify     → Slack/Teams notification of deployment result
```

## Branch Strategy

| Branch | Purpose | Deploys To |
|---|---|---|
| `main` | Production-ready code | Production (manual trigger) |
| `develop` | Integration branch | Staging (auto on merge) |
| `feature/*` | Feature development | Preview environment (auto on PR) |
| `hotfix/*` | Production fixes | Production (expedited review) |

## Quality Gates

A PR cannot be merged unless:

- [ ] All lint checks pass
- [ ] All type checks pass
- [ ] All tests pass
- [ ] No decrease in test coverage
- [ ] At least 1 code review approval
- [ ] Architecture compliance check passes (no ORM/framework leakage)
- [ ] Secret scan passes (gitleaks, `.github/workflows/secret-scan.yml`)
- [ ] Database migration guard passes (`.github/workflows/migrations.yml`)

---

# 🐳 Container Strategy

---

## Dockerfile (Multi-Stage Build)

```dockerfile
# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx nx build api --prod

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist/apps/api ./
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 3333
CMD ["node", "main.js"]
```

## Container Health Checks

```yaml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:3333/health"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 40s
```

---

# 🔄 Zero-Downtime Deployment

---

## Strategy: Rolling Update

1. Deploy new version alongside old version
2. New instances pass health checks
3. Load balancer shifts traffic to new instances
4. Old instances drain connections and shut down

## Requirements

- Database migrations must be backward-compatible
- No breaking API changes within a version
- Graceful shutdown handling (drain in-flight requests within 30s)

## Graceful Shutdown

```typescript
// main.ts
app.enableShutdownHooks();

process.on('SIGTERM', async () => {
  // 1. Stop accepting new requests
  // 2. Wait for in-flight requests to complete (30s max)
  // 3. Close database connections
  // 4. Close Kafka producer
  // 5. Close Redis connections
  // 6. Exit
});
```

---

# 📊 Health Check Endpoints

---

| Endpoint | Purpose | Auth Required |
|---|---|---|
| `GET /health` | Basic liveness | No |
| `GET /health/ready` | Readiness (DB + Kafka + Redis) | No |
| `GET /health/detailed` | Full dependency status | Admin only |

### Readiness Check Response

```json
{
  "status": "ok",
  "checks": {
    "database": { "status": "ok", "latencyMs": 3 },
    "kafka": { "status": "ok", "latencyMs": 12 },
    "redis": { "status": "ok", "latencyMs": 1 }
  }
}
```

---

# 💾 Backup & Disaster Recovery

---

## Backup Schedule

| Data | Frequency | Retention | Method |
|---|---|---|---|
| PostgreSQL | Every 6 hours | 30 days | pg_dump + WAL archiving |
| Kafka topics | Continuous | 7 days (topic retention) | Built-in replication |
| Redis | Every 1 hour | 24 hours | RDB snapshots |
| Configuration | On every change | Indefinite | Git version control |

## Recovery Objectives

| Metric | Target |
|---|---|
| RPO (Recovery Point Objective) | 6 hours |
| RTO (Recovery Time Objective) | 1 hour |

## Disaster Recovery Procedure

1. Provision new infrastructure from IaC templates
2. Restore PostgreSQL from latest backup
3. Replay WAL logs to minimize data loss
4. Deploy application containers
5. Verify health checks
6. Update DNS / load balancer

---

# 📊 Monitoring & Alerting

---

## Key Metrics

| Metric | Alert Threshold |
|---|---|
| API response time (p99) | > 2 seconds |
| Error rate (5xx) | > 1% of requests |
| Database connection pool utilization | > 80% |
| Kafka consumer lag | > 1000 messages |
| Disk usage | > 85% |
| Memory usage | > 85% |
| Failed integration count | > 0 (immediate alert) |

## Log Aggregation

All logs must be shipped to a centralized logging system (ELK, Datadog, CloudWatch) in structured JSON format with:

- `requestId`
- `correlationId`
- `traceId`
- `tenantId`
- `userId`
- `service` name
- `level`
- `timestamp`
