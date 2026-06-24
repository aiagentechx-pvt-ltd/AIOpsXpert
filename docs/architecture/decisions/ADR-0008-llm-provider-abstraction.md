# ADR-0008 — Pluggable LLM Provider Abstraction

- **Status:** Accepted
- **Date:** 2026-05-26 (formalising a pre-existing decision)
- **Scope:** Every AI / LLM feature in the platform
- **Related:** [AI_AGENT_SPEC.md](../../../AI_AGENT_SPEC.md), [ADR-0009](ADR-0009-ai-credential-architecture.md), [feedback_ai_provider](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/feedback_ai_provider.md)

---

## Context

AIOpsXpert targets Indian regulated industries and global enterprise. AI / LLM features (work-order drafting, anomaly explanation, parts recommendation, deviation root-cause suggestion, audit summarisation, operator chatbot) are central to the product roadmap from Month 4 onward.

Single-provider lock-in is a structural risk:

- **Procurement.** Indian enterprise buyers often have existing contracts (Microsoft Azure OpenAI, AWS Bedrock) or sovereignty constraints (data must stay on-prem or on Indian cloud).
- **Data residency / regulation.** Pharma + defence-adjacent customers may forbid US-hosted inference. Self-hosted Qwen / Llama variants address this.
- **Cost.** Different providers win for different workloads (cheap GPT-4o-mini for parts lookups, premium Claude Opus for deviation root-cause reasoning).
- **Capability.** Vision, long-context, structured output, audio — capability matrices differ by provider and evolve monthly.
- **Vendor risk.** Provider outages, model deprecations, policy changes (e.g., usage restrictions for industrial customers) must be a config change, not a code change.

## Decision

### `LlmProvider` interface in `libs/ai`

All AI / LLM features call models through a `LlmProvider` interface. Concrete adapters live in `libs/ai/src/providers/`:

- `ClaudeProvider` (Anthropic, default)
- `OpenAIProvider` (OpenAI GPT family)
- `GeminiProvider` (Google)
- `QwenProvider` (Alibaba; also covers self-hosted Qwen variants via custom endpoint)
- `MistralProvider` (Mistral; also covers self-hosted Mistral)
- `OpenAICompatibleProvider` (generic adapter for self-hosted OSS models that expose the OpenAI-compatible API surface — Ollama, vLLM, LM Studio, etc.)

The interface exposes the core capabilities the platform relies on:

```ts
interface LlmProvider {
  readonly name: string;
  complete(req: CompletionRequest): Promise<CompletionResponse>;
  stream(req: CompletionRequest): AsyncIterable<CompletionChunk>;
  embed(req: EmbeddingRequest): Promise<EmbeddingResponse>;
  // Capability flags — features check before invoking
  supportsVision: boolean;
  supportsToolUse: boolean;
  supportsStructuredOutput: boolean;
  maxContextTokens: number;
}
```

Features that need vision, tool use, or structured output check the capability flag and degrade gracefully (or refuse) if the configured provider lacks support.

### Cross-cutting concerns live ABOVE the provider, not inside it

The provider abstraction does only one thing: bridge to a model. Everything else lives above it in `libs/ai`:

- **PII redaction** before the prompt leaves AIOpsXpert. Redaction rules per tenant; non-bypassable.
- **Prompt caching** (Anthropic-native; emulated for other providers via local key).
- **Rate limiting** per tenant + per feature + per credential.
- **Cost tracking and capping** — every call writes to `tenant_ai_usage_log` (see [ADR-0009](ADR-0009-ai-credential-architecture.md)).
- **Audit logging** — every prompt and response is captured (or hashed for size) into the audit ledger when called from a regulated context.
- **Output validation / safety filtering** — schema validation for structured output; refusal handling.
- **Retry, fallback, circuit-breaker** — handled by the router (next ADR), not the adapter.

A provider adapter is a thin translator. It must not add domain logic, audit logic, or cost logic.

### Selection happens at two scopes

- **Per tenant** — default provider via `tenant_configs.aiProvider`.
- **Per feature** — feature-level routing in `tenant_ai_feature_routing` (e.g., "Claude Sonnet for WO drafting, GPT-4o-mini for parts lookup, self-hosted Qwen for sensitive deviation analysis").

Selection logic is centralised in `LlmRouter` (covered by [ADR-0009](ADR-0009-ai-credential-architecture.md)).

### Defaults and current model picks

- **Default provider:** Claude.
- **Default model:** Claude Sonnet (latest — currently `claude-sonnet-4-6` as of 2026-05-26).
- **Reasoning-heavy tasks:** Claude Opus 4-7.
- **Fast / cheap tasks:** Claude Haiku 4-5 or GPT-4o-mini (per tenant routing).
- **Embeddings default:** OpenAI `text-embedding-3-small` (no equivalent in Claude family at time of writing); swap to provider-native when available.

Model IDs are not hardcoded in feature code. They come from the routing table.

## Alternatives considered

- **Direct Anthropic SDK calls everywhere.** Fastest to prototype. Procurement-blocking for customers with existing Azure OpenAI contracts. Rejected.
- **LangChain or LlamaIndex as the abstraction.** Adds a heavy dependency, opinionated chain abstractions we do not need, and a third-party that has changed its API surface aggressively. Rejected.
- **OpenRouter or similar BYO-key proxy.** Adds a network hop and a third-party in the audit story. Acceptable as one of many providers (via `OpenAICompatibleProvider`), not as the abstraction.
- **Per-feature hardcoded provider.** Has the routing table benefit but not the runtime swap, BYOK, or fallback story. Rejected.

## Consequences

**Positive**
- Provider swap is a routing-table change, not a deploy.
- BYOK + per-feature routing + fallback chains are achievable (see [ADR-0009](ADR-0009-ai-credential-architecture.md)).
- New providers added by writing one adapter file.
- Self-hosted models supported via the OpenAI-compatible adapter.

**Negative / Costs**
- Capability differences across providers create feature-flag complexity (some features unavailable on some providers).
- The interface is the lowest common denominator unless capability flags are checked carefully.
- Some provider-specific optimisations (Anthropic prompt caching, Gemini context caching, OpenAI batch API) need provider-specific code paths inside their adapter.

## Enforcement

- Code review: any `import { Anthropic } from '@anthropic-ai/sdk'` or `import { OpenAI } from 'openai'` outside `libs/ai/src/providers/` is rejected.
- Feature code calls `aiRouter.completeForFeature('wo-drafting', request)`, never a provider directly.
- Integration test: each feature must pass with at least two different providers configured.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised pluggable LLM provider abstraction as ADR. |
