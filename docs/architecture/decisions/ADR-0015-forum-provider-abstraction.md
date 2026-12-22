# ADR-0015 — Forum Provider Abstraction (Discourse v1, Migration-Ready)

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** Community forum feature (Month 9 deliverable in [months-4-9.md](../../roadmap/months-4-9.md))
- **Related:** [feedback_forum_migration_ready](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/feedback_forum_migration_ready.md)

---

## Context

A community forum is a Month 9 deliverable — a place for operators and maintenance teams across tenants to share troubleshooting tips, ask questions, and surface common asset / industry knowledge.

Building a forum from scratch is several months of work (auth, posts, replies, moderation, search, notifications, mobile). Off-the-shelf forum software solves this in days. **Discourse** is the obvious choice: mature, OSS, SSO-friendly, well-maintained, deployable on our infrastructure.

But "Discourse forever" is a structural risk:

- **Data residency.** Some Indian enterprise customers require all community data in Indian DCs; Discourse has limited multi-region options.
- **Enterprise customisation.** Branding, deep AIOpsXpert integration, custom moderation rules may exceed what Discourse plugins support.
- **Acquisition / licence risk.** Discourse is OSS but vendor risk exists for any third-party.
- **Customer URL stability.** If we switch forum software later, existing post URLs and user accounts must not break.

The migration-ready pattern is established in this codebase: WhatsApp messaging is implemented via `MetaWhatsAppProvider implements WhatsAppProvider` — same approach can be applied to community.

## Decision

### `ForumProvider` interface in `libs/community`

A `ForumProvider` interface in `libs/community` defines the platform's needs:

```ts
interface ForumProvider {
  readonly name: string;

  // SSO bridge
  generateSsoToken(user: PrincipalSnapshot): Promise<string>;
  validateProviderCallback(req: ProviderAuthRequest): Promise<UserSyncEvent>;

  // Read paths
  listCategories(tenantId: string): Promise<CategorySummary[]>;
  listThreads(tenantId: string, categoryId: string, page: Pagination): Promise<PaginatedResult<ThreadSummary>>;
  getThread(tenantId: string, threadId: string): Promise<ThreadDetail>;

  // Write paths
  createThread(tenantId: string, input: CreateThreadInput): Promise<ThreadSummary>;
  postReply(tenantId: string, threadId: string, input: ReplyInput): Promise<ReplyId>;
  moderateAction(tenantId: string, action: ModerationAction): Promise<void>;

  // Webhooks / events
  parseWebhook(body: unknown, sig: string): Promise<ForumEvent[]>;
}
```

V1 implementation: `DiscourseProvider implements ForumProvider`. Future swaps drop in by writing a new adapter.

### ID translation table — `community_thread_mapping`

URLs and user accounts must remain stable across provider swaps. A translation table maps internal IDs to provider-specific IDs:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Internal thread ID — appears in AIOpsXpert URLs, deep links, notifications |
| `tenant_id` | UUID | Scope |
| `provider` | enum | `discourse` / `custom` / future |
| `provider_thread_id` | varchar | Whatever the provider calls it |
| `provider_category_id` | varchar |  |
| `slug` | varchar | URL-stable slug |
| `created_at`, `migrated_at` | timestamps |  |

Same pattern applies for users (`community_user_mapping`), categories, and reply IDs.

URLs in AIOpsXpert use the internal `id` and `slug`: `mms.example.com/community/thread/<internal-id>/<slug>`. The forum module resolves the internal ID to the provider ID via the mapping table on every read. Provider swaps update the mapping rows; URLs are unchanged.

### SSO bridge, not embedded login

AIOpsXpert users do not see a "Sign in to forum" prompt. The first time a user visits the forum:

1. AIOpsXpert generates a short-lived SSO token via `ForumProvider.generateSsoToken(principal)`.
2. The forum frame (or Discourse iframe / redirect, depending on integration mode) accepts the token and creates the user if needed.
3. Subsequent visits are session-cookied within the forum subdomain.

User profile data (display name, avatar, role) propagates from AIOpsXpert / IAM into the forum on every SSO event — the forum is a read-only mirror of identity from IAM (per [ADR-0004](ADR-0004-iam-boundary.md)).

### Webhooks land on a stable internal endpoint

The forum provider posts webhooks to `POST /api/v1/community/webhooks/<providerSlug>` in AIOpsXpert. The adapter parses the body and emits normalised `ForumEvent` types (`ThreadCreated`, `ReplyPosted`, `UserFlagged`, etc.) on the internal event bus. Downstream consumers (notifications, analytics, moderation queues) subscribe to the normalised events — never to provider webhooks directly.

### Tenant isolation

Discourse is multi-instance-per-tenant in the deployed configuration (one Discourse instance per AIAgentechX customer cluster), with category-level separation inside an instance for sub-tenants of a single customer. Cross-tenant content leakage is impossible by deployment, not by policy.

### Strict prohibitions

- **No direct Discourse API calls from AIOpsXpert code** outside `libs/community/src/providers/discourse.provider.ts`. Code review enforces.
- **No provider-specific IDs leak into AIOpsXpert URLs, notifications, or analytics.** Always the internal ID.
- **No provider-specific data shapes** in `libs/community`'s domain models. Everything is normalised at the adapter boundary.

## Alternatives considered

- **Build a custom forum from scratch.** Months of work; no business reason to do this in v1. Rejected for v1; revisit only if Discourse blocks a real enterprise sale.
- **Embed Discourse directly with no abstraction.** Fastest, but every future provider swap or deep-integration request becomes a rewrite. Rejected.
- **Use an enterprise SaaS forum** (Bevy, Insided, Tribe). Vendor lock-in plus data-residency issues. Considered for evaluation only.
- **Embed Discourse but expose no abstraction; rewrite later.** "We'll abstract it when we need to" never happens; provider-specific assumptions metastasise. Rejected.

## Consequences

**Positive**
- Discourse ships fast in Month 9.
- Future provider swap (custom build, different SaaS, Indian-DC variant) is contained to one adapter file + mapping table backfill.
- URLs, user accounts, and notification deep links survive provider swaps.
- The same migration-ready pattern as `WhatsAppProvider` — proven in this codebase.

**Negative / Costs**
- The translation table adds a small read overhead on every forum page load (mitigated with a Redis cache).
- The abstraction shape is the lowest common denominator; provider-specific features may need feature-flagged passthroughs.

## Enforcement

- Code review: any `import` from `discourse-api-js` or `axios.post('https://discourse.example.com/...')` outside `libs/community/src/providers/` is rejected.
- Schema review: any new `community_*` table must include `provider` and `provider_*_id` columns where applicable.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised forum provider abstraction (Discourse v1) as ADR. |
