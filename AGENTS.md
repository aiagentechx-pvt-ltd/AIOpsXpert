# Mandatory Implementation Instructions

These rules are mandatory for every agent, engineer, and future implementation task in this repository. Read this file and ALL of the following before changing code: `FEATURES.md`, `API_SPEC.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `TESTING_STRATEGY.md`, `AI_AGENT_SPEC.md`, `FRONTEND_RULES.md`, `BACKEND_RULES.md`, `DATABASE_RULES.md`, and [`docs/engineering/readability-guide.md`](docs/engineering/readability-guide.md). For screens, also `UI_RULES.md` and `AIOPSXPERT_FRONTEND_MANIFESTO.md`.

## How to build a task

**The issue is the plan.**

- Start only from a **ready task**: an issue made with the *Ready task* form, giving one module, the contract, the files, a file to copy, acceptance criteria (`AC1`…) with test cases (`TC1`…), and what is out of scope. Read it with `gh issue view <number>`. If a field is missing, stop and say which one.
- Before writing code, restate the issue's plan in a few lines (files, functions, tests) and wait for approval.
- If the issue is wrong, or the work needs another module, a contract change or a new dependency: stop, comment on the issue, and wait for the planner. Never re-plan silently.

**Claim and isolate.**

- Before the first change, assign the issue and add the `in-progress` label. Don't start an issue that is someone else's or already in progress.
- One task, one branch (`feature/123-short-name`, `bugfix/123-short-name`), one module. The pull request title starts with the issue number (`#123: …`) and its description says `Closes #123`, so the issue closes when the pull request merges.

**The loop.**

1. Write the failing tests for the acceptance cases, named after them (`#123 TC1 …`).
2. Write the smallest code that passes them. Follow the file the issue says to copy. Reuse before writing.
3. Run the local gate (below) and read every line of the diff.
4. Pass the diff, `git diff origin/main` (committed and uncommitted changes), to the `code-reviewer` and `readability-reviewer` agents. They cannot run commands, so whoever runs the task gives them the diff. Fix what they find.
5. After the owner approves the commit and push, open the pull request with the template filled in, including the local gate results.

**Shared session settings.** `.claude/settings.json` applies to every Claude Code session that opens this repository on a developer's machine. It switches on two plugins: superpowers (plan, test first, verify before claiming done) and andrej-karpathy-skills (its karpathy-guidelines skill: small, surgical changes), which comes from the marketplace declared in the same file. It sets high effort, and opus as the advisor model, so a session can have its plan checked before it writes code. It also turns off the commit trailer, the pull request footer and the session link, because commits and pull requests here carry no attribution lines. Personal settings go in `.claude/settings.local.json`, which git ignores.

Cloud sessions (sessions in an Anthropic-hosted environment) read less of it. A cloud session does not add the declared marketplace, so each person who runs cloud sessions adds the andrej-karpathy-skills plugin to their own claude.ai account under Customize → Plugins. A cloud session opened on several repositories reads only `enabledPlugins` and `extraKnownMarketplaces`, so the effort, advisor and attribution settings do not apply there; the Claude Code docs do not say whether a cloud session opened on this repository alone applies them. So in every cloud session, read back each commit message, pull request and comment, and remove any attribution trailer or footer before you push or post.

On a developer's machine, the marketplace is pinned with `ref` to a commit that was reviewed, so a change upstream reaches no local session until someone reviews it. The pin does not reach a plugin installed on a claude.ai account, and the superpowers plugin comes unpinned from the official marketplace. To move to a newer version, review its commits and set `ref` to the new full commit SHA. A SHA in `ref` needs Claude Code 2.1.324 or later (check with `claude --version`). The mobile repository, `aiopsxpert-mobile`, has the same `.claude/settings.json`: keep the two the same, and change both together.

Switching andrej-karpathy-skills on in the settings file does not install it on a developer's machine. In each clone:

- **Install it once:** open a session and trust the folder, which fetches the marketplace. Then run `claude plugin install andrej-karpathy-skills@karpathy-skills --scope local` in a terminal. The local scope leaves the shared settings file unchanged.
- **After you pull a moved `ref`:** open a session, which moves the marketplace to the new `ref`. Then run `claude plugin uninstall andrej-karpathy-skills@karpathy-skills --scope local` in a terminal and install it again. `claude plugin update` is not enough: it can record the new commit but keep the old files.

**Keep it small.**

- Make the smallest change that fully solves the task. No features, options, abstractions, settings or error paths that nothing needs yet.
- Change only what the task needs. No reformatting (except for the format check, see Local gate), renaming or refactoring on the side. Remove what your own change left unused; other problems you notice go in the pull request description or a new issue.
- Write down what you assume. If the task can mean two things, ask. Never settle it silently.
- Finish the job: callers, tests, and the docs and rules files the change affects (`FEATURES.md`, module docs).

**Never** push to `main`, merge or approve your own work, force-push a shared branch, edit a merged migration, hand-edit `package-lock.json`, or add a dependency without approval.

**Local gate.** Run it before you push and paste the results into the pull request. CI runs lint, the architecture check, the tests and the build on every pull request into `main`, with a secret scan and the database migration guard. #44 adds the other checks. CI is the merge gate: merge only when every check has passed.

```bash
git fetch origin
npm run gate:local
```

It checks the whole repository in about two minutes and stops at the first failure. Its parts, in this order:

```bash
npm run lint
npm run format:check:changed   # only files that differ from origin/main
npm run depcruise:validate     # layer boundaries
npm run quality:knip           # unused files, exports and dependencies
npm run quality:jscpd          # copied code
npm run quality:baselines      # no baseline of these checks grew
npm test
npm run build
```

- Fix what fails, then run that part again. Run the whole gate once more before you push.
- When the format check names a file you changed, run `npm run format:changed` and commit the formatting on its own. This is the one exception to "no reformatting".
- When `npm test` misses a page of the web app that no longer exists, delete `apps/web/.next`: it holds types of an older build.

A pre-commit hook (`.githooks/pre-commit`, switched on by `npm install`) lints the staged files on every commit. It does not replace the local gate, and it must never be skipped with `--no-verify`.

Say plainly in the pull request what you did not check and any risk the reviewer should know.

## Readability card

Every line meets [`docs/engineering/readability-guide.md`](docs/engineering/readability-guide.md), whoever or whatever wrote it.

- R1 Use the domain's words, one term per concept.
- R2 Names say what a value holds.
- R3 No empty names: not `data`, `tmp`, `obj`, `val`, `info`, `Manager`, `Helper`, `Util`.
- R4 Guards first, return early; nesting at most three levels.
- R5 One function, one job.
- R6 At most three positional parameters; no boolean flag arguments. Constructors are exempt.
- R7 No nested ternaries, no puzzle one-liners.
- R8 No magic values.
- R9 Build only what the task needs.
- R10 Reuse before you write.
- R11 Validate at the boundary (class-validator DTOs in `libs/api-contracts`, or Zod); trust the types inside.
- R12 Follow the pattern next to you, unless it breaks another rule on this card.
- R13 Leave nothing behind: no unused code, debug logs, or TODO without an issue.
- R14 Types state the contract: no `any`, no `as` to quiet the compiler, no `!`.
- R15 Exact values: money and quantities keep their precision and their currency or unit. Server time is the record time.
- R16 Errors name the thing and the value.
- R17 Never swallow an error; catch only to handle.
- R18 Comments say why, never what.
- R19 Short docs where people look.
- R20 A test name is a behaviour in domain words.
- R21 Test behaviour, not internals.
- R22 Each layer does its job.
- R23 No queries in loops.
- R24 One purpose, reviewable in one sitting.
- R25 The junior test: someone in their first three months could change it safely, using only the module's docs and the readability guide.

## Architecture Boundary

All features must preserve framework and ORM independence so the system can move from NestJS to another Node runtime, or from TypeORM to another persistence tool, without rewriting business behavior.

Required dependency flow:

```text
Controller / API adapter
  -> Application service, orchestration only
  -> libs/workflow, libs/assignment, libs/audit, libs/integration, or another pure business engine
  -> Domain repository interface from libs/domain
  -> Infrastructure implementation from libs/database or another adapter lib
  -> PostgreSQL or another external system
```

Dependency direction must point inward toward domain and business libraries. Domain and business libraries must not import delivery or infrastructure concerns.

## Non-Negotiable Rules

- No TypeORM, NestJS, HTTP, Kafka, Redis, filesystem, or database-specific types in `libs/domain`, `libs/workflow`, `libs/assignment`, `libs/audit`, or other business libraries.
- No business rules in controllers. Controllers only validate/accept API input, call application services, and return responses.
- No business rules hidden in infrastructure repositories. Repositories persist and retrieve domain data; they do not decide lifecycle, assignment, SLA, audit, or compliance behavior.
- Application services in `apps/api` orchestrate only. They may load data, call pure engines, save results through domain repository interfaces, publish events through abstractions, and map errors/responses.
- Do not inject or depend on a generic repository from application/domain code. Use domain-specific repository interfaces from `libs/domain`.
- Generic/base repositories are infrastructure helpers only and must stay behind domain-specific repository implementations.
- Do not expose TypeORM entities, `Repository<T>`, `DeepPartial`, query builders, decorators, or ORM return shapes outside `libs/database`.
- API DTOs and response contracts belong in `libs/api-contracts`; domain models must not depend on API DTOs.
- Cross-cutting integrations such as event buses, connectors, logging, and persistence must be behind interfaces or adapter boundaries.
- Framework-specific decorators are allowed in delivery/adapter code only, such as NestJS controllers/modules and TypeORM entity classes.

## Regulated Process Workflow Invariants

These invariants govern any code touching Line Clearance, IPQA, Batch Release, Deviation, Changeover orchestration, and future regulated process flows (Permit-to-Work, Calibration, Material Issue, CAPA). They are binding on every agent and engineer. See [ADR-0001](docs/architecture/decisions/ADR-0001-regulated-process-workflow.md) for full context, defaults, rationale, and the explicit non-goals.

- **Append-only audit ledger.** Every state transition, signature, evidence upload, approval, rejection, and definition version bump writes an immutable row in `libs/audit`. No `UPDATE`. No `DELETE`. No `TRUNCATE` outside documented retention jobs that themselves write audit-of-audit rows. Aggregate row updates are allowed for read efficiency; the audit ledger is the legal record and wins on disagreement.
- **Workflow definitions are append-only.** `workflow_definition_versions` rows are never mutated after `frozenAt` is set. Editing a definition writes a new version row. Instances bind permanently to `workflow_definition_version_id` and never migrate in-flight. Deprecation requires all linked instances terminal AND retention satisfied.
- **No type-sniffing in engines.** Neither `WorkflowEngine` (work orders) nor `ProcessWorkflowEngine` (regulated flows) ever branches on a workflow's identity. `if (type === 'LC')` and equivalents are forbidden. Behavior is driven entirely by declarative `StageDefinition` and `GateDefinition` rows.
- **No KPI events.** KPIs (Changeover Duration, QA Waiting Time, Machine Idle Time, OEE, MTTR, etc.) are derived projections of the operational event stream computed in the analytics layer. The system never emits a parallel KPI event alongside the underlying operational event.
- **Tenant isolation extends to all new surface area.** Every `ProcessWorkflowDefinition`, `ProcessWorkflowDefinitionVersion`, `ProcessWorkflowInstance`, regulated aggregate (`LineClearanceRecord`, `IpqaInspectionRecord`, `Deviation`, `Batch`, `BatchReleaseRecord`, `EvidenceRecord`), audit row, `DomainEvent<T>` envelope, and evidence blob storage prefix carries `tenantId`. Cross-tenant joins, queries, event subscriptions, and blob reads are forbidden at every layer including infrastructure adapters.
- **Server time is the legal record time.** `trustedOccurredAt = serverOccurredAt`. Device clocks (`deviceOccurredAt`) are retained for forensic and drift-detection purposes only and never used for ordering, retention windows, audit replay, or analytics.
- **Events are immutable; aggregates are projections.** Aggregate rows must always be reproducible by deterministic replay of their event stream. An aggregate row that changed without emitting a corresponding event is a defect. Event ordering is guaranteed only within an aggregate, never globally.
- **Identity verification is a separate audit event from approval.** E-signatures emit two linked audit rows: one for the authentication challenge (`SignatureChallenged` / `SignatureCompleted`) and one for the workflow action (`GateApproved` / `GateRejected`). Conflating them is forbidden.
- **Evidence blobs are immutable and content-hashed.** `blobSha256` is computed at capture, verified on upload, re-verified on retrieval. Mismatch quarantines the record and writes an `EvidenceTamperDetected` audit row. Annotations are separate evidence rows, never mutations of the parent.

## Repository Pattern

Every persistent aggregate or module must have:

- a domain model or value type in `libs/domain`,
- a domain-specific repository interface in `libs/domain`,
- an injection token or equivalent adapter binding that does not expose the framework,
- an infrastructure implementation in `libs/database` or another adapter library,
- explicit mapper functions between infrastructure entities and domain objects,
- tests proving business behavior through domain/business engines without needing TypeORM or NestJS.

Repository methods must describe domain intent, for example `findActiveWorkOrders`, `listWorkOrderHistory`, or `saveInspection`. Avoid vague generic calls in business code when a domain-specific method communicates the use case.

## Business Logic Placement

Place lifecycle transitions, validation rules, assignment selection, reassignment behavior, SLA logic, audit decisions, compliance checks, retry decisions, and sync conflict resolution in pure libraries such as:

- `libs/workflow`
- `libs/assignment`
- `libs/audit`
- `libs/integration`
- `libs/event-bus`
- `libs/utils` only for truly generic helpers

If a rule would still matter after replacing NestJS, TypeORM, Kafka, or the web/mobile UI, it belongs in a business/domain library, not an adapter.

## Error Handling Strategy

Domain and business libraries throw pure error classes such as `VersionConflictError`, `InvalidTransitionError`, `NoEligibleWorkerError`, and `CircularDependencyError`. These errors must NOT extend or import any framework-specific exception type (e.g., no `BadRequestException`, `NotFoundException` from NestJS).

Application services must NOT catch and re-wrap domain errors. They should let domain errors propagate to the delivery layer.

A global exception filter in the delivery layer (`apps/api`) is responsible for:

- mapping domain error classes to HTTP status codes,
- wrapping all error responses in the `BaseResponse` envelope with `success: false`,
- attaching an `intlCode` for client-side internationalization,
- logging the error with `requestId`, `correlationId`, `traceId`, `userId`, and `tenantId`,
- never exposing stack traces, SQL queries, or internal paths in the response.

Refer to `ERROR_HANDLING.md` for the complete domain-error-to-HTTP mapping table.

## Tenant Isolation

Every repository query MUST filter by `tenantId`. The `tenantId` is extracted from the JWT token issued by the centralized IAM system, never from the request body or URL parameters.

- Repository interfaces must accept `tenantId` as a parameter on every query method.
- Cross-tenant queries are forbidden in application services.
- Admin/ops tooling that performs cross-tenant queries must log every access in the audit trail.
- Infrastructure repositories must never return data for a tenant other than the one specified.
- User management, role assignment, menu permissions, and theme/branding are handled by the centralized IAM system. MMS only consumes the JWT claims (tenant_id, user_id, role, permissions).
- All MMS business configuration (SLA policies, industry type, calibration settings, GPS config) is managed within MMS itself, keyed by the IAM `tenant_id`. MMS does NOT depend on IAM for business logic configuration.

## Observability Contract

Every incoming HTTP request must be assigned a `requestId` (generated by middleware if not provided by the client in `X-Request-Id`). The `correlationId` and `traceId` headers are optional and propagated if provided.

These trace identifiers must flow through:

- application services,
- domain engine calls (via context parameters),
- event bus publish calls,
- audit log records,
- error log entries,
- outbound integration calls.

All logs must be structured JSON with fields: `level`, `timestamp`, `requestId`, `correlationId`, `traceId`, `tenantId`, `userId`, `service`, `message`.

## Response Interceptor

All controllers must return responses wrapped in `BaseResponse` from `libs/api-contracts`. To avoid DRY violations, a global NestJS interceptor should handle this wrapping automatically. Controllers should return raw data and the interceptor wraps it in `{ success: true, data: <result> }`.

Error responses are handled by the global exception filter, not by the interceptor.

## Dependency Injection

Business engines (`WorkflowEngine`, `AssignmentEngine`, `AuditEngine`), the event bus (`EventBus`), and all repositories must be injected via dependency injection tokens. Do not instantiate them inline with `new` inside application services.

- Define injection tokens in `libs/domain` or the owning library.
- Register implementations in the NestJS module (`apps/api`).
- This enables testability (mock injection) and swappability (swap `InMemoryEventBus` for `KafkaEventBus` via configuration).

## Design Principles

All code must follow SOLID, DRY, KISS, YAGNI, Tell Don't Ask, high cohesion, low coupling, explicit boundaries, and dependency inversion. Prefer small, purposeful modules and domain names over generic abstractions. Add abstractions only when they protect a real boundary or remove meaningful duplication.

## Mandatory OWASP Compliance

All code implementations must strictly adhere to the OWASP security principles. Agents and developers must enforce the following controls to mitigate the OWASP Top 10 vulnerabilities:

1. **A01:2021 – Broken Access Control**:
   - **Strict Tenant Isolation**: Every repository query MUST enforce tenant isolation using the JWT-resolved `tenantId`. Never trust a client-supplied `tenantId` in payload or request parameters.
   - **Enforce Least Privilege**: Implement granular role-based access checks (using permission matrices in `libs/auth`) at the controller/delivery layer. No business logic or queries may bypass authorization guards.

2. **A02:2021 – Cryptographic Failures**:
   - **Secure Data in Transit**: Force TLS 1.3/1.2 for all database, redis, message broker, and external service communication.
   - **Production Secrets Hardening**: Never store plain secrets or API keys in code or `.env` files in production environments; load them securely via a Secrets Manager (e.g., AWS Secrets Manager, HashiCorp Vault).

3. **A03:2021 – Injection**:
   - **No Raw Queries**: Never build or execute dynamic, unparameterized SQL, NoSQL, or OS command strings using raw string interpolation/concatenation. Use TypeORM QueryBuilder parameterization or domain repository patterns.
   - **Schema Validation & Sanitization**: Validate all inputs using Zod schemas or `class-validator` decorators. Sanitize and escape all input string fields before outputting to prevent HTML/XSS injection.

4. **A04:2021 – Insecure Design**:
   - **Fail-Safe Defaults**: Deny access by default. Design all fallback paths to handle exceptions and return access denied.
   - **Architectural Isolation**: Keep domain and business engines purely logical. Never mix delivery, data storage, or transport concerns with business algorithms.

5. **A05:2021 – Security Misconfiguration**:
   - **No Information Leakage**: The global exception filter must catch all uncaught exceptions, sanitize them, and NEVER expose raw SQL queries, stack traces, system paths, or ORM errors in API responses.
   - **Hardened Server Contexts**: Keep CORS configurations strictly scoped to verified domain origins in production environments.

6. **A06:2021 – Vulnerable and Outdated Components**:
   - **Dependency Scans**: Ensure that all third-party dependencies are actively scanned (`npm audit`) and kept up to date. Avoid adding dependencies that lack strong community maintenance or security histories.

7. **A07:2021 – Identification and Authentication Failures**:
   - **Token Validation Security**: Authenticate strictly using RS256-signed JWTs from the centralized IAM system. Never use insecure client-side local storage for JWT tokens; enforce `httpOnly`, `secure`, and `sameSite` cookies where applicable.

8. **A08:2021 – Software and Data Integrity Failures**:
   - **Secure Dependency Supply**: Ensure all libraries and components used in the application pipeline are verified via package locks (`package-lock.json`) and signature verifications.

9. **A09:2021 – Security Logging and Monitoring Failures**:
   - **Observability and Correlation**: Every log must strictly include `requestId`, `correlationId`, `traceId`, `tenantId`, and `userId` to enable tracing across services.
   - **Comprehensive Auditing**: Build tamper-proof, append-only audit trails for high-privilege activities (e.g., electronic signatures for pharma compliance under 21 CFR Part 11).

10. **A10:2021 – Server-Side Request Forgery (SSRF)**:
    - **Outbound Request Isolation**: Validate, parse, and restrict all user-provided URLs/endpoints to safe lists or strictly sanitise before executing outbound HTTP integration calls.

## Documentation And Completion Gate

Every `FEATURES.md` task is incomplete until the implementation includes:

- domain/business behavior documented at the owning module or exported API level,
- repository boundaries documented when new persistence behavior is added,
- public DTOs, commands, events, and integration payloads documented enough for another agent to use correctly,
- tests for pure business logic and adapter integration where applicable,
- a final self-check confirming no framework or ORM leakage crossed into domain/business libraries.

When adding or changing a feature, update `FEATURES.md` with both implementation status and validation status.

## Related Specifications

- `API_SPEC.md` — API routes, payloads, error codes, rate limiting
- `SECURITY.md` — Authentication, authorization, tenant isolation, encryption
- `ERROR_HANDLING.md` — Error propagation, domain-to-HTTP mapping, i18n codes
- `DEPLOYMENT.md` — Infrastructure, CI/CD, migrations, zero-downtime deploys
- `TESTING_STRATEGY.md` — Test pyramid, coverage requirements, GMP validation
- `AI_AGENT_SPEC.md` — Agent types, decision boundaries, LLM integration, guardrails
- `FRONTEND_RULES.md` — Mobile-first design, Lighthouse targets, lazy loading, i18n, accessibility, design system, component patterns (web + mobile)
- `BACKEND_RULES.md` — Controller rules, service orchestration, business engine purity, API contracts, event bus, module organization
- `DATABASE_RULES.md` — Domain models, repository interfaces, TypeORM entities, mappers, tenant isolation, migrations, query performance, audit compliance
- `ROLE_ASSIGNMENT_SPEC.md` — Granular schema, logic, and API specs for dynamic roles and assignment engine
