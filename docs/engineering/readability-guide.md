# Readability guide

Every line in this repository meets this guide, whoever or whatever wrote it. The test behind all of it is **R25, the junior test**: someone in their first three months could change it safely, using only the module's docs and the readability guide.

The short form of each rule (the "readability card") is in [`AGENTS.md`](../../AGENTS.md). This page explains each rule with examples from this stack: NestJS and TypeORM on the API, class-validator contracts in `libs/api-contracts`, pure business libraries in `libs/*`, Next.js on the web and React Native on mobile.

The `readability-reviewer` agent (`.claude/agents/readability-reviewer.md`) reviews a diff against this page and reports findings by rule ID.

## Naming

**R1. Use the domain's words, one term per concept.** A work order is a `workOrder` everywhere: entity, DTO, service, screen and test. Don't call the same thing `ticket` in one file and `job` in the next. When the domain has a word (indent, check-in, line clearance), use it.

**R2. Names say what a value holds.** `assignedTaskIds`, not `ids`. `slaDeadlineAt`, not `date`. A boolean reads as a yes/no question: `isOverdue`, `hasEvidence`.

**R3. No empty names.** Not `data`, `tmp`, `obj`, `val`, `info`, `result2`, and no classes called `Manager`, `Helper` or `Util`. If a module of helpers seems needed, name it after what it does (`sla-deadline.ts`, not `utils.ts`).

## Functions and flow

**R4. Guards first, return early; nesting at most three levels.** Reject bad input and missing records at the top, then write the main path flat. Count levels from the function body: an `if` inside a `for` inside the body is two levels; a callback body starts its own count. A fourth level is extracted into a named function.

```ts
// Good
if (!task) throw new EntityNotFoundError('Task', taskId);
if (task.status === WoTaskStatus.Completed) return task;
return this.complete(task);
```

**R5. One function, one job.** A service method that loads, decides, saves and notifies is four functions. Decisions belong in pure libraries (`libs/workflow`, `libs/assignment`, …); the service orchestrates.

**R6. At most three positional parameters; no boolean flag arguments.** `assign(task, user, true)` hides what `true` means. When a flag picks between two behaviours, give each behaviour its own named function (`assignBySupervisor(task, user)`); when it is a genuine option on a request, pass an object with named fields, as the request DTOs do. Constructors (dependency injection) are exempt.

**R7. No nested ternaries, no puzzle one-liners.** Write the `if`. Clever chains of `?.`, `??`, `&&` and spreads that need a minute to read are rewritten as plain statements.

**R8. No magic values.** A number or string with meaning gets a named constant or an enum next to where it is used: `const CHECK_IN_MAX_AGE_MS = 10_000`, `WoTaskStatus.InProgress`, not `10000` or `'in_progress'`.

## Simplicity: the anti-slop rules

These are the rules that most often separate maintainable code from generated filler.

**R9. Build only what the task needs.** No options, settings, abstractions, extension points or error paths that nothing uses yet. A function with one caller does not need a strategy interface. Three similar lines beat a premature abstraction.

**R10. Reuse before you write.** Search for an existing helper, engine, repository method, DTO or component first. A second implementation of something that exists is a bug waiting to diverge.

**R11. Validate at the edge, trust the types inside.** Untrusted input is validated once, where it enters: class-validator DTOs in `libs/api-contracts` for HTTP (Zod schemas are also allowed, per the OWASP section of `AGENTS.md`), and explicit parsing for queue and webhook payloads. Inside the system, functions trust their typed arguments and do not re-check them defensively.

**R12. Follow the pattern next to you.** A new controller looks like the controllers beside it; a new repository follows the repository pattern in `DATABASE_RULES.md`; a new screen follows its neighbours. If the local pattern is wrong, fix it in its own issue, not silently in yours. R12 never overrides the other rules: if a neighbour breaks R1–R3, R13, R14 or R17, do not copy that part.

**R13. Leave nothing behind.** No unused imports, functions, parameters, files or feature flags. No `console.*` or debug code. No commented-out code. No `TODO` without an issue number (`// TODO(#123): …`).

## Types

**R14. Types state the contract.** No `any`, no `as` to quiet the compiler, no non-null `!`. If the type is wrong, fix the type. Unknown external data is `unknown` until validated.

**R15. Exact values.** Two separate rules:

- *Money and quantities* are stored in `decimal` columns with an explicit precision and scale (see `asset-baseline.entity.ts`), never accumulated in JavaScript floating point where precision matters, and always kept with their currency or unit.
- *Time:* server time is the record time (`trustedOccurredAt`); device clocks are informational only.

## Errors

**R16. Errors name the thing and the value.** `new EntityNotFoundError('WorkOrder', workOrderId)`, not `new Error('not found')`. Domain errors are pure classes from the business libraries; the global exception filter maps them to HTTP (see `ERROR_HANDLING.md`).

**R17. Never swallow an error; catch only to handle.** A `catch` either recovers in a specific, intended way, or adds context and rethrows, or logs a background failure that must not fail the caller (and says so in a comment). An empty `catch {}` or a `catch` that returns a default without saying why is a defect.

## Comments and docs

**R18. Comments say why, never what.** The code says what. A comment explains a decision, a constraint or a non-obvious consequence: why the order matters, why a value is cached, why an error is deliberately not rethrown.

**R19. Short docs where people look.** A module's exported API has a short doc comment. A pure library documents its rules at the top of the file that owns them. When a change alters behaviour that a README, `FEATURES.md` or a rules file describes, update it in the same change.

## Tests

**R20. A test name is a behaviour in domain words.** `"opens the technician's open task on the scanned asset"`, not `"test findOpenTasks 2"`. When an issue lists test cases, the test name carries the case id: `'#123 TC2 rejects a check-in without location permission'`.

**R21. Test behaviour, not internals.** Assert on what a caller can observe: return values, saved records, published events, rendered text. Do not assert on private methods or on how many times an internal helper ran. Prefer "a second request does not create a second record" over "the repository was called once".

## Layers

**R22. Each layer does its job.** Controllers accept and validate input and call a service. Application services orchestrate. Business rules live in pure libraries. Repositories persist and retrieve. No business rule in a controller or a repository; no framework or ORM type in a business library. (`AGENTS.md` → Architecture Boundary.)

**R23. No queries in loops.** Load what a loop needs before it starts, or add a repository method that fetches the set in one query. An `await` on the database inside `for`/`map` over a list of unknown length is a defect.

## The change itself

**R24. One purpose, reviewable in one sitting.** A pull request does one issue, at most about 400 changed lines; split larger work into issues. No renames, reformatting or drive-by refactors mixed into a behaviour change. Formatting that the format check asks for is a commit of its own.

**R25. The junior test.** Someone in their first three months could change it safely, using only the module's docs and the readability guide. Before handing a change over, read it that way. If they would need to ask you what something does, rename it, simplify it, explain why in a comment, or add the missing line to the module's docs.

## Which rules the machine checks

`npm run gate:local` runs every check in this table except the two agents.

| Check | Rules it covers | How |
| --- | --- | --- |
| TypeScript compiler | R14 (type errors) | `npm run build`, `npm test`; the specs of the API and most libraries are not covered yet (#375) |
| ESLint (with sonarjs, security and no-unsanitized) | R6 (parameters), R7 (nested ternaries), R13 (unused code, `console`), R14 (`any`, `!`) | `npm run lint`; existing violations are in `eslint-suppressions.json`, which may only shrink |
| knip | R13 (unused files, exports and dependencies) | `npm run quality:knip`; existing findings are in `quality/knip-baseline.json`, which may only shrink |
| jscpd | R10 (copied code) | `npm run quality:jscpd`; existing copies are in `quality/jscpd-baseline.json`, which may only shrink |
| Baseline checker | no new entries or higher counts in the three files above | `npm run quality:baselines`; see `tools/quality/README.md` |
| Prettier | layout of the changed files | `npm run format:check:changed` |
| dependency-cruiser | R22 (layer boundaries) | `npm run depcruise:validate` |
| Unit tests | R20, R21 | `npm test` |
| `readability-reviewer` agent | R1–R25 | on the branch diff before the pull request |
| `code-reviewer` agent | correctness and `AGENTS.md` rules | on the branch diff before the pull request |

Everything else is checked by the reviewer reading the diff.
