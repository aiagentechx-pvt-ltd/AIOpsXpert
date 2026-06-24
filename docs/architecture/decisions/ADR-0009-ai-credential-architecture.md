# ADR-0009 — AI Credential & Routing Architecture (Two-Table + Envelope Encryption + BYOK)

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision)
- **Scope:** All AI / LLM credential storage, routing, fallback, and usage tracking
- **Related:** [ADR-0008](ADR-0008-llm-provider-abstraction.md), [SECURITY.md](../../../SECURITY.md), [project_ai_credential_architecture](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/project_ai_credential_architecture.md)

---

## Context

[ADR-0008](ADR-0008-llm-provider-abstraction.md) establishes that AIOpsXpert supports many LLM providers. This ADR specifies how their credentials are stored, how features are routed to credentials, and how usage is tracked.

Three requirements drive the design:

1. **BYOK (Bring Your Own Key).** Enterprise customers will not place their AI spend on AIAgentechX's billing — they want to plug in their own Anthropic / OpenAI / Azure key.
2. **Per-feature routing with fallback.** Tenant says: "Claude Sonnet for work-order drafting (primary), GPT-4o-mini as fallback. Self-hosted Qwen for sensitive deviation analysis only, no fallback."
3. **Cost guard-rails.** Per-credential and per-tenant monthly caps. Audit-grade usage log for chargeback.

A naïve "single JSONB blob on `tenant_configs`" approach satisfies none of these and creates a painful migration when BYOK becomes a sales-blocker.

## Decision

### Three tables in `libs/database`

#### 1. `tenant_ai_credential`

Stores credentials. One row per (tenant, provider, account label).

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | PK |
| `tenant_id` | UUID | FK to tenant; indexed |
| `provider` | enum | `claude` / `openai` / `gemini` / `qwen` / `mistral` / `openai-compatible` |
| `account_label` | varchar | Customer-chosen label (e.g., "Anthropic prod", "Azure OpenAI EU") |
| `api_key_ciphertext` | bytea | Envelope-encrypted; never plaintext |
| `endpoint_url` | varchar | For self-hosted / Azure deployments; null for SaaS defaults |
| `is_byok` | boolean | True if customer-owned; false if platform-provided |
| `cost_cap_monthly_usd` | numeric | Hard cap; router refuses calls when exceeded |
| `is_active` | boolean | Soft-disable without deleting |
| `created_at`, `updated_at`, `created_by` | timestamps + UUID | Audit |

Unique constraint: `(tenant_id, provider, account_label)`.

#### 2. `tenant_ai_feature_routing`

Maps features to credentials with priority for fallback.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | PK |
| `tenant_id` | UUID | Indexed |
| `feature_key` | varchar | e.g., `wo.drafting`, `parts.recommendation`, `deviation.rca` |
| `priority` | int | 1 = primary, 2..N = fallbacks |
| `credential_id` | UUID | FK to `tenant_ai_credential` |
| `model_id` | varchar | Provider-specific model name (e.g., `claude-sonnet-4-6`) |
| `temperature`, `max_tokens`, `system_prompt_override` | tunables | Optional per-routing-row overrides |
| `is_active` | boolean |  |

Unique constraint: `(tenant_id, feature_key, priority)`.

#### 3. `tenant_ai_usage_log`

Append-only ledger. Powers cost tracking, chargeback, audit, and observability.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigserial | PK |
| `tenant_id` | UUID | Indexed |
| `feature_key` | varchar | Indexed |
| `credential_id` | UUID | |
| `model_id` | varchar | |
| `status` | enum | `success` / `rate_limited` / `cost_capped` / `error` / `fallback_used` |
| `input_tokens`, `output_tokens`, `cached_input_tokens` | int | From provider response |
| `cost_usd` | numeric | Computed from provider pricing × tokens |
| `latency_ms` | int | |
| `request_id`, `correlation_id`, `trace_id`, `user_id` | trace fields | See [ADR-0007](ADR-0007-observability-contract.md) |
| `prompt_hash`, `response_hash` | sha256 | For audit (not full payload — privacy) |
| `error_class`, `error_message_sanitised` | text | Null on success |
| `created_at` | timestamp | Indexed `(tenant_id, created_at)` |

**Append-only.** No UPDATE, no DELETE. Per the audit invariant in [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 4.

### Envelope encryption for credentials

A two-layer key model:

- **KEK (Key Encryption Key)** — held in AWS KMS / HashiCorp Vault / equivalent.
- **DEK (Data Encryption Key)** — per-tenant; generated on first credential save; encrypted by the KEK; stored encrypted in `tenant_dek_registry`.
- **API key** — encrypted by the per-tenant DEK; stored as `api_key_ciphertext` in `tenant_ai_credential`.

**Pilot bootstrap:** `KMS_KEK_BASE64` env var with a single platform-wide KEK is acceptable until Month 7 SOC 2 prep, at which point migration to AWS KMS or Vault is mandatory.

**Key rotation:** rotating the KEK does not require re-encrypting credentials — only re-encrypting DEKs. Rotation runbook in `docs/runbooks/` (to be authored).

### Routing logic

`LlmRouter.completeForFeature(tenantId, featureKey, request)`:

1. Load routing for `(tenantId, featureKey)` from cache (see below).
2. Walk priorities ascending.
3. For each routing row:
   - Skip if credential is `is_active = false`.
   - Skip if credential is over its `cost_cap_monthly_usd` for the current month (computed from `tenant_ai_usage_log`, cached 60s).
   - Decrypt the API key on demand (never cached in plaintext beyond the call).
   - Call the provider adapter.
   - On success: log to `tenant_ai_usage_log` with status `success` (or `fallback_used` if not the primary), return.
   - On retryable error (HTTP 429, 5xx, network timeout): log `rate_limited` / `error`, continue to next priority.
   - On non-retryable error (HTTP 4xx other than 429): log `error`, return error.
4. If all routes exhaust: throw `NoLlmRouteAvailableError` (pure domain error per [ADR-0005](ADR-0005-error-handling.md)).

### Redis caching of routing config

- Key: `ai:routing:${tenantId}:${featureKey}`
- TTL: 60 seconds.
- Invalidation: on UPDATE/INSERT to `tenant_ai_feature_routing` or `tenant_ai_credential`, publish `ai.routing.changed` on the event bus; subscriber invalidates the key.
- No app restart required to change routing.

### UI

`apps/web/src/app/settings/ai/page.tsx` exposes:

- **Credentials tab** — add / rotate / test / revoke. API key masked after save (`sk-...XXXX`). "Test" performs a small probe call and logs to `tenant_ai_usage_log`.
- **Routing tab** — drag-and-drop priority per feature. Add fallback rows.
- **Usage tab** — month-to-date spend per credential, per feature, per model. Cost cap progress bars.

### Audit and compliance

- Every credential write (create / update / rotate / revoke) writes an audit row.
- Decryption operations are audited (`who decrypted what credential at what time`) but the audit row never contains the plaintext.
- BYOK customers can request export of `tenant_ai_usage_log` rows for the tenant; the export is on-demand and audited.

## Alternatives considered

- **Single JSONB on `tenant_configs.aiConfig`.** Fastest. Impossible to support BYOK + multiple accounts + per-feature routing + cost caps without painful migrations later. Rejected.
- **Vault-only credential store with no AIOpsXpert table.** Removes the credential row, complicates the BYOK lifecycle ("which secret in Vault belongs to which tenant for which provider?"). Rejected — Vault stores the encryption keys, the AIOpsXpert table stores the ciphertext.
- **Per-tenant DB schema with credential columns.** Schema-per-tenant is rejected at the platform level (see [ADR-0006](ADR-0006-tenant-isolation.md)).
- **Customer-supplied AWS IAM role for Bedrock instead of API keys.** Supported as a future credential type once a Bedrock provider adapter ships; not a v1 decision.

## Consequences

**Positive**
- BYOK is a first-class flow from day one. No migration when enterprise demands it.
- Per-feature routing + fallback are config changes, not code.
- Cost guard-rails are enforced before the provider call, not after the bill arrives.
- Usage log is append-only and audit-grade; supports chargeback, FinOps, and compliance review.
- Envelope encryption satisfies SOC 2 CC6.1 and ISO 27001 A.10.1.1.

**Negative / Costs**
- More moving parts than a single JSONB blob. Three tables to maintain.
- KMS / Vault dependency in production (pilot bootstrap is acceptable).
- Routing complexity needs good UI to avoid customer self-foot-shooting; mitigated by validation (e.g., refuse routing that points to inactive credential).

## Enforcement

- API key columns in DB are typed `bytea` and never `text`. Schema review check.
- Code review: no `process.env.ANTHROPIC_API_KEY` or similar inside `libs/ai/src/providers/`. Provider adapters receive API key as a constructor parameter from the router.
- Test: hitting an LLM endpoint with no active routing returns `NoLlmRouteAvailableError`, not a 500.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised AI credential & routing architecture as ADR. |
