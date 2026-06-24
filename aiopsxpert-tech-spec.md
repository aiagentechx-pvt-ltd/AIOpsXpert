# 🏗️ AIOpsXpert Nx Monorepo Architecture

---

# 🧠 TECH STACK

* Monorepo: Nx
* Backend: NestJS + TypeORM + PostgreSQL
* Frontend: Next.js (React)
* Mobile: React Native (CLI, not Expo)
* Event Bus: Kafka
* Distributed Lock: Redis (Redlock)
* Auth: JWT + SAML (future)
* Offline Sync: Custom (event-based)

---

# 📁 ROOT STRUCTURE

```text
AIOpsXpert/
├── apps/
│   ├── api/              # NestJS backend
│   ├── web/              # Next.js frontend
│   ├── mobile/           # React Native app
│   ├── admin/            # internal ops UI (optional)
│
├── libs/
│   ├── domain/
│   ├── database/
│   ├── workflow/
│   ├── assignment/
│   ├── audit/
│   ├── integration/
│   ├── event-bus/
│   ├── auth/
│   ├── api-contracts/
│   ├── ui/
│   ├── utils/
│
├── tools/
├── nx.json
├── package.json
```

---

# 🔥 CORE RULE

```text
apps = delivery layer
libs = business logic
```

---

# 🧱 DOMAIN LAYER

## libs/domain

Pure business models (NO framework code)

```ts
Asset
WorkOrder
WoTask
User
WorkerSession
Assignment
```

---

# ⚙️ WORKFLOW ENGINE

## libs/workflow

Handles:

* Work order lifecycle
* WO_TASK generation
* dependency + group execution
* status transitions
* history events

---

# ⚖️ ASSIGNMENT ENGINE

## libs/assignment

Handles:

* load calculation
* idle detection
* SLA-based assignment
* preemption logic
* reassignment triggers

---

# 🔐 AUDIT & COMPLIANCE

## libs/audit

* audit logging engine
* electronic signatures
* compliance rules (GMP / 21 CFR Part 11)

---

# 🗄️ DATABASE LAYER

## libs/database (TypeORM)

```text
database/
├── entities/
├── migrations/
├── subscribers/
├── seeds/
├── data-source.ts
```

---

## Example Entity

```ts
@Entity()
class WorkOrder {
  @PrimaryGeneratedColumn()
  id: string;

  @Column()
  status: string;

  @VersionColumn()
  version: number;
}
```

---

## Rules

* All entities include `tenant_id`
* Use soft deletes
* Use version column for concurrency

---

# 🔄 EVENT SYSTEM (KAFKA)

## libs/event-bus

```text
event-bus/
├── producers/
├── consumers/
├── schemas/
├── kafka.service.ts
```

---

## Topics

```text
asset.created
downtime.detected
workorder.created
task.completed
assignment.performed
```

---

## Rule

```text
NO direct service-to-service calls
→ use events
```

---

# 🔐 DISTRIBUTED LOCK (REDLOCK)

---

## Use Cases

* Prevent double assignment
* Prevent duplicate work order creation
* Ensure single task execution

---

## Implementation

```ts
lock.acquire("workorder:123", 5000)
```

---

---

# 🔌 INTEGRATION LAYER

## libs/integration

```text
integration/
├── core/
│   ├── adapter/
│   ├── mapper/
│   ├── retry/
│
├── connectors/
│   ├── wms/
│   ├── mes/
│   ├── hris/
│   ├── sap/
│   ├── tally/
```

---

## Connector Pattern

Each connector implements:

```ts
interface Connector {
  handleInbound(event)
  sendOutbound(data)
}
```

---

---

# 🔐 AUTH MODULE

## libs/auth

* JWT auth
* RBAC
* Guards
* SSO-ready (SAML)

---

---

# 🔗 API CONTRACTS

## libs/api-contracts

* DTOs
* request/response types
* shared validation schemas

---

---

# 🌐 BACKEND (NestJS)

## apps/api/src/modules

```text
asset/
work-order/
wo-task/
assignment/
audit/
integration/
auth/
user/
```

---

## Structure per module

```text
controller/
service/
repository/
dto/
```

---

---

# 📱 MOBILE (OFFLINE-FIRST)

## apps/mobile

```text
mobile/
├── features/
│   ├── work-order/
│   ├── qr-scan/
│   ├── assignment/
│
├── offline/
│   ├── event-store/
│   ├── sync-engine/
```

---

## Offline Flow

```text
User action →
    store locally →
    sync to backend →
    resolve conflicts (version-based)
```

---

---

# 🌐 FRONTEND (Next.js)

## apps/web

* dashboard
* work orders
* assignment view
* admin screens

---

---

# ⚙️ ENVIRONMENT

```text
.env
.env.dev
.env.prod
```

---

---

# 🧠 MULTI-TENANCY

All tables include:

```text
tenant_id
```

---

---

# 📊 OBSERVABILITY

Include:

```text
request_id
correlation_id
trace_id
```

---

---

# 🚀 DEV COMMANDS

```bash
nx serve api
nx serve web
nx run mobile:start
nx affected:build
```

---

---

# ⚠️ CRITICAL RULES

---

* ❌ No business logic in controllers
* ❌ No direct DB access outside database lib
* ❌ No tight coupling between modules
* ❌ No synchronous cross-service calls

---

---

# 🧠 FINAL ARCHITECTURE

```text
Web / Mobile
      ↓
NestJS API
      ↓
Domain + Workflow + Assignment (libs)
      ↓
Database + Event Bus + Integration Layer
      ↓
External Systems (WMS/MES/HRIS/ERP)
```

---

---

# 🚀 MVP BUILD ORDER

---

1. domain + database
2. workflow (WO + WO_TASK)
3. assignment engine
4. Kafka event system
5. mobile QR + offline
6. integration (MES first)

---

---

# 🔥 FINAL NOTE

This is not a CRUD app.

This is:

* Event-driven system
* Workforce orchestration engine
* Integration platform

---
