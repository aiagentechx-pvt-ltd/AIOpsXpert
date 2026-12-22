# Months 4–9 Roadmap: Post-Pilot Scale-out

> **Historical.** This roadmap covered June to November 2026 and is no longer maintained. The open issues set what is built next.

**Status**: Approved 2026-05-18
**Owner**: Founder / CTO
**Horizon**: 2026-06 through 2026-11 (6 months, 24 weeks)
**Predecessor**: 90-day plan (Sprints 0–5) — completed 2026-05-18, two Vizag pilots live

---

## Context

The 90-day plan closed Sprints 0–5 and shipped two Vizag-area factory pilots. This roadmap covers the items deferred in the 90-day "Out of Scope" section, plus the natural next phase: enterprise GTM readiness, AI parity with UpKeep Nova / MaintainX CoPilot, and global expansion beyond India.

**Permanently excluded** (off-strategy per [competitive_analysis.md](../business/competitive_analysis.md)):

- No-code workflow builder (UpKeep Studio clone) — explicitly off-strategy.
- Full IoT sensor marketplace (Tractian model) — we sell software, not hardware.

---

## Strategic Sequencing

```text
Month 4  : Enterprise Foundation       — SOC 2 prep, libs/ai scaffold, ES locale
Month 5  : AI Parity                   — WO drafting, summaries, parts recommendation
Month 6  : Predictive ML + EHS         — anomaly detection, failure prediction, safety
Month 7  : Compliance Milestone        — SOC 2 Type 1 audit, ISO 27001 gap, pen-test
Month 8  : Global Expansion            — FR/PT locales, multi-currency, GDPR, multi-region
Month 9  : Academy + Community + T2    — training, Discourse forum, SOC 2 Type 2 mid-check
```

---

## Month 4 (Weeks 13–16): Enterprise Foundation

**Goal**: Lay the groundwork for enterprise sales — compliance prep, multi-provider AI library, observability maturity.

### `libs/ai` scaffold with pluggable provider abstraction + credential model

The AI library ships with three things on day one: provider abstraction, credential storage, and a routing engine. Doing all three together adds ~3 days to month 4 but prevents a painful refactor in month 5–6 when BYOK becomes a sales-blocker.

#### Provider interface

```typescript
// libs/ai/src/llm-provider.ts
interface LlmProvider {
  name: string;
  complete(request: LlmRequest): Promise<LlmResponse>;
  embed(text: string): Promise<number[]>;
  supportsStreaming: boolean;
  supportsTools: boolean;
}
```

Built-in adapters: `ClaudeProvider` (default), `OpenAiProvider`, `GeminiProvider`, `QwenProvider`, `MistralProvider`, `OpenAiCompatibleProvider` (works with vLLM, Ollama, self-hosted Qwen, Llama).

#### Two-table credential + routing model

Credentials and routing live in dedicated tables, not as a JSONB column. This enables BYOK, multiple accounts per provider, per-feature routing, fallback chains, and per-credential cost caps.

```sql
CREATE TABLE tenant_ai_credential (
  id                  UUID PRIMARY KEY,
  tenant_id           UUID NOT NULL,
  provider            VARCHAR NOT NULL,        -- 'claude' | 'openai' | 'gemini' | 'qwen' | 'mistral' | 'azure-openai' | 'self-hosted'
  account_label       VARCHAR,
  api_key_ciphertext  BYTEA NOT NULL,          -- envelope-encrypted
  endpoint_url        VARCHAR,                 -- Azure OpenAI / self-hosted / regional endpoints
  organization_id     VARCHAR,
  is_byok             BOOLEAN NOT NULL,        -- true = tenant pays provider, false = platform billed
  is_active           BOOLEAN NOT NULL,
  cost_cap_monthly    NUMERIC,                 -- nullable = no cap
  created_at          TIMESTAMPTZ,
  updated_at          TIMESTAMPTZ,
  rotated_at          TIMESTAMPTZ,
  UNIQUE (tenant_id, provider, account_label)
);

CREATE TABLE tenant_ai_feature_routing (
  tenant_id           UUID NOT NULL,
  feature_key         VARCHAR NOT NULL,        -- 'wo_drafting' | 'parts_recommendation' | 'summary' | 'embedding'
  priority            INT NOT NULL,            -- 1 = primary, 2+ = fallback
  credential_id       UUID NOT NULL REFERENCES tenant_ai_credential(id),
  model_id            VARCHAR NOT NULL,        -- 'claude-sonnet-4-6' | 'gpt-4o' | etc.
  max_tokens          INT,
  temperature         NUMERIC,
  PRIMARY KEY (tenant_id, feature_key, priority)
);

CREATE TABLE tenant_ai_usage_log (
  id                  BIGSERIAL PRIMARY KEY,
  tenant_id           UUID NOT NULL,
  credential_id       UUID NOT NULL,
  feature_key         VARCHAR NOT NULL,
  model_id            VARCHAR NOT NULL,
  prompt_tokens       INT,
  completion_tokens   INT,
  cost_usd            NUMERIC(10,6),
  latency_ms          INT,
  status              VARCHAR,                 -- 'success' | 'rate_limited' | 'cost_capped' | 'error'
  request_id          UUID,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX ON tenant_ai_usage_log (tenant_id, created_at);
```

#### Envelope encryption for keys

API keys are never stored in plaintext.

```text
KMS-held KEK (never leaves KMS)
  → wraps per-tenant DEK (stored on tenant_config)
    → encrypts api_key_ciphertext (stored on tenant_ai_credential)
```

Pilot phase: single AES-256-GCM key from `KMS_KEK_BASE64` env var is acceptable.
Before SOC 2 audit (month 7): migrate to AWS KMS or HashiCorp Vault.
Required by SOC 2 CC6.1 (Logical Access) and ISO 27001 A.10.1.1 (Cryptographic controls).

#### Dynamic routing (no app restart)

```text
1. Admin updates tenant_ai_feature_routing via /settings/ai
2. Service publishes 'ai.routing.changed' to event bus
3. Subscriber invalidates Redis key `ai:routing:${tenantId}:${featureKey}` (TTL 60s)
4. Next request loads fresh config
```

Same pattern as Sprint 5's feature-flag kill-switch.

#### Fallback chain executor

```typescript
async function complete(tenantId: string, featureKey: string, req: LlmRequest) {
  const chain = await this.loadRouting(tenantId, featureKey);  // ordered by priority
  for (const route of chain) {
    if (await this.isCostCapped(route.credentialId)) continue;
    try {
      const cred = await this.decryptCredential(route.credentialId);
      const provider = this.registry.get(cred.provider);
      const resp = await provider.complete({
        ...req,
        apiKey: cred.apiKey,
        endpoint: cred.endpointUrl,
        model: route.modelId,
      });
      await this.logUsage(tenantId, route, resp);
      return resp;
    } catch (err) {
      if (isRetryable(err)) continue;  // 429, 5xx, timeout → try next priority
      throw err;
    }
  }
  throw new Error(`All providers exhausted for ${featureKey}`);
}
```

#### Safeguards above the provider (never bypassed by provider swap)

- PII redaction filter (regex + entity recognition) before every outbound prompt.
- Per-credential cost cap enforcement (real-time tally from `tenant_ai_usage_log`).
- Audit trail: every credential change writes to existing `audit_log`.

#### Tenant admin UI

`apps/web/src/app/settings/ai/page.tsx` — three tabs:

- **Credentials**: add / rotate / test / revoke per provider. Key masked after save. Test button calls a 1-token `complete()` and shows latency + cost.
- **Routing**: drag-and-drop priority chain per feature. Live cost projection.
- **Usage**: month-to-date spend per credential and per feature, with daily breakdown chart.

**Definition of done**:

- Unit tests pass for all 6 provider adapters.
- A tenant can add an Anthropic credential, an OpenAI credential, and configure WO drafting to use Claude with GPT-4o fallback — entirely via the UI, no code change.
- A deliberately-poisoned primary credential triggers automatic fallback to secondary within one request.
- PII redaction blocks a phone-number leak in a test prompt.
- Cost cap of $1 hits and routes to fallback / hard-blocks correctly.

### SOC 2 + ISO 27001 preparation (parallel)

Both certifications are committed — see [project_compliance_commitments.md](../../docs/internal/compliance-commitments.md). Most controls overlap (~70%); parallel prep adds ~15% extra audit effort, not 100%.

- Engage auditor (Vanta / Drata / Secureframe).
- Gap analysis against SOC 2 Trust Services Criteria AND ISO 27001 Annex A.
- Implement: centralised access reviews (quarterly), background-check policy, vendor risk register, formalised incident response (extends the runbooks shipped in Sprint 5).
- Begin ISMS documentation (ISO 27001 specific — scope statement, statement of applicability, risk treatment plan).

**Definition of done**: Auditor confirms readiness for SOC 2 Type 1 observation period (3 months minimum). ISO 27001 gap report identifies <30 open controls.

### Spanish (ES) locale wired

- `apps/web/src/locales/es.json` — translate all keys (professional translator, not LLM).
- Mobile: extend i18next config with `es`.

**Definition of done**: Toggle to ES on web + mobile changes every visible string. Spot-check by a native speaker.

### Observability maturity

- Wire OpenTelemetry traces (already bootstrapped in Sprint 5) to Honeycomb or Grafana Tempo.
- p99 latency dashboards per endpoint family.
- Alert thresholds: p99 > 2s, error rate > 0.5%, DLQ dead-item count > 0.

**Definition of done**: A deliberately slow endpoint triggers a PagerDuty alert within 2 minutes.

### Offline sync hardening (existing engine ships in pilots; production needs more)

The mobile offline-sync engine at `apps/mobile/src/offline/sync-engine/` already does exponential backoff + version-based conflict resolution. Five production-grade gaps must close before scaling beyond pilots:

1. **Idempotency keys on every mutation.** Mobile generates UUID v4 before the network call, stored with the queued mutation. Server accepts `X-Idempotency-Key` header and `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING`. Replays after flaky network are safe no-ops. Required on: WO create, task transitions, calibration record, downtime report, inventory usage — every write endpoint.

2. **Attachment-first upload pattern.** Photos go to S3 via presigned URL FIRST, then the WO/inspection mutation references the S3 key. If S3 succeeds but mutation fails → retry mutation only, never re-upload. Offline placeholders get replaced with real S3 keys on first successful sync. New files: `apps/mobile/src/offline/upload-queue.ts`, presigned-URL endpoint on `apps/api/src/modules/uploads/`.

3. **Conflict UI — never silent overwrite.** Server 409 stops auto-retry. Mobile shows 3-way merge: "Server: status=APPROVED. Your change: status=COMPLETED. Both?" User picks; decision recorded in `conflict_resolution_log` for audit. "Force overwrite" allowed but requires explicit confirm.

4. **Visible local DLQ.** Drain queue FIFO on reconnect. Failed items move to a local DLQ table (SQLite on device) with a visible badge. User can inspect, retry, or discard. No hidden failures.

5. **OS-level background sync.** Android WorkManager + iOS BGTaskScheduler. Opportunistic sync when app not foregrounded. Each task < 30s to fit platform budget.

**Definition of done**: 1000-call replay with random network failures lands exactly one of each mutation (idempotency proven); a deliberately staged conflict produces the 3-way merge UI (not silent overwrite); battery-saver mode + closed app still syncs queued items within 30 min of reconnect.

---

## Month 5 (Weeks 17–20): AI Parity

**Goal**: Match UpKeep Nova and MaintainX CoPilot on the three highest-value AI features. All features use the `libs/ai` provider abstraction.

### AI work-order drafting

- New endpoint: `POST /api/v1/ai/draft-work-order` — accepts free-text description + optional photo, returns drafted WO with title, type, priority, suggested asset, suggested parts.
- Critical file: `apps/api/src/modules/ai/ai-draft.controller.ts` (new).
- Mobile: voice-to-text → AI draft → user confirms → submit. Reuses existing mobile WO create flow.

**Definition of done**: A field tech dictates "the compressor in shed 2 is making a grinding noise" and gets a usable WO draft in <3 seconds. Tested with at least 3 LLM providers via config swap.

### AI smart summaries

- WO detail page shows AI-generated summary: inferred root cause, key events, time-to-resolve, parts used.
- Computed on-demand, cached in Redis (TTL 24h, keyed by `${woId}:${updatedAt}`).

**Definition of done**: Summary generation <2s. User can regenerate with a feedback prompt.

### AI parts recommendation

- When creating a WO for asset X, suggest spare parts based on (a) historical usage on similar assets, (b) WO type, (c) asset's maintenance manual if uploaded.
- Critical file: `libs/ai/src/recommendation.engine.ts` (new) — uses RAG over uploaded manuals via pgvector extension.

**Definition of done**: Top-3 part suggestions appear in WO creation flow with >70% click-through on real pilot data after 4 weeks of usage.

---

## Month 6 (Weeks 21–24): Predictive ML + EHS

**Goal**: Beat Tractian on predictive features without selling hardware. Ship the EHS module for safety-conscious enterprise buyers.

### Anomaly detection — shift-aware + robust statistics + hierarchical model

The naive "rolling 7-day z > 3" is wrong for industrial telemetry (false positives explode). Production-grade design:

#### Architecture (one shared model, never per-tenant)

- **One global model artefact.** `tenant_id` is a feature, not a partition. Asset-class generalization (a centrifugal pump in factory A behaves like one in factory B). Hierarchical Bayesian priors: population prior across tenants, per-tenant posterior updates the prior as data accumulates. New tenants get sensible defaults from day one. Tenant-specific fine-tunes are exceptions, not the rule (`KL(posterior || prior) > threshold`).
- **Single MLflow experiment, single deployed model server, single Grafana dashboard.** Rollback = deploy previous artefact.

#### Detection — never plain 3σ on raw data

- **Operating-state clustering.** HDBSCAN groups readings per `(asset_id, reading_type)` into regimes — idle / low-load / high-load / shutdown. Each cluster owns its baseline. New table: `asset_operating_state`.
- **Shift-aware composite key.** Baselines stored per `(asset_id, reading_type, shift_id, day_type)` where `day_type ∈ { weekday, weekend, holiday, planned_shutdown }`. Fall back to broader keys when sparse. New table: `asset_baseline`.
- **EWMA, not fixed window.** Decay factor per metric (vibration: fast, ambient temp: slow). No 7-day cliff.
- **Per-metric detector selection.** Profile first ~1000 readings:
  - normal-ish → robust z = `(x − median) / (1.4826 × MAD)`, threshold `> 3.5`
  - skewed → log-transform first, then robust z
  - bimodal → operating-state cluster + per-cluster percentile (>99th)
  - long-tail → percentile-only (>99th or <1st)
  - Persist choice in `detector_config`; re-evaluate weekly.
- **Event-driven baseline reset.** Subscribe to `pm.completed`, `downtime.resolved`, `asset.transferred`. Reset baseline accumulators for the affected asset. Post-maintenance behaviour must NOT be scored against pre-maintenance norm.

#### Pipeline cadence (three independent layers)

| Layer | Cadence | What it does |
|---|---|---|
| Streaming features | continuous (Kafka) | EWMA / rolling stats / percentile maintained in Redis + Postgres snapshot every 5 min |
| Event-triggered reset | within seconds | Bus subscribers clear accumulators on PM/downtime events |
| Drift detection | hourly | KS test on last-hour vs baseline; `p < 0.01` → mark `drift_event`, alert, queue retrain |
| Weekly full retrain | weekly | Only the global population model — per-asset baselines update continuously |

Critical files: `libs/predictive/src/anomaly.engine.ts` (extend), `services/feature-pipeline/` (new Kafka consumer — Python or NestJS), `services/ml-trainer/` (Python sidecar — population model only).

**Definition of done**: A pilot's vibration sensor showing real deviation creates a WO within 60s. Sensor showing 0 kW during a planned shift change does NOT create a WO. Post-PM readings do not generate anomalies against pre-PM baseline. K6 false-positive rate < 2% on a labelled test set.

### Failure prediction + Asset health score 0–100 — explainable, not opaque

The health score is COMPUTED from named weighted components, never an opaque ML output. Every drop must show its reason and a suggested action.

#### Formula

```text
health = 100
  - vibration_anomaly_penalty       (max 30)
  - overdue_pm_penalty               (max 20)
  - calibration_overdue_penalty      (max 15)
  - recent_downtime_penalty          (max 15)
  - drift_detected_penalty           (max 10)
  - temperature_excursion_penalty    (max 10)
```

Weights configurable per tenant (table: `health_score_weights`). Pharma tenant weights calibration heavier; automotive weights vibration.

#### UI breakdown shown for every score

```text
Pump-A12 · Health 67/100  (down from 92 over 14 days)

  -20  vibration anomaly         (started 3 days ago)  →  [Investigate]
  -10  PM overdue                (due 2 days ago)      →  [Schedule]
  -3   minor temperature spike    (last 24h)            →  [Monitor]

[30-day trend chart with PM-done + anomaly-detected annotations]
```

Every component clickable → drills to underlying readings/records. Suggested action button per component. SHAP attributions exposed only for ML sub-components (vibration anomaly score), never for the top-level number.

Survival analysis (Cox PH) on `downtime_record` + `meter_reading` produces a `time_to_failure` estimate that feeds into the vibration_anomaly_penalty — it doesn't bypass the explainable formula.

Persistence: `asset_health_snapshot` daily row per asset with `score` + `components_json` for trend + audit.

**Definition of done**: Asset health updates daily; UI shows the breakdown with drill-down + actions; one pilot avoids an unplanned downtime where the score predicted it.

### EHS / Safety module

- New entities: `IncidentReport`, `NearMissReport`, `JobSafetyAnalysis`, `SafetyChecklist`.
- Mobile: photo capture + GPS-stamped incident filing, offline-capable.
- Indian Factory Act compliance reports — extend the templates seeded in Sprint 3.
- Integration: when a WO is high-priority + critical asset, auto-attach a JSA template.

**Definition of done**: A pilot site logs ≥5 near-misses per month. Monthly Factory Act compliance report generates without manual intervention.

---

## Month 7 (Weeks 25–28): Compliance Milestone

**Goal**: SOC 2 Type 1 in hand. ISO 27001 roadmap locked. Pen-test passed. Enterprise GTM unblocked.

### SOC 2 Type 1 audit

- Auditor walks the controls implemented in months 4–6.
- Remediate findings (typically 5–15 items).
- **Definition of done**: SOC 2 Type 1 report issued. 12-month Type 2 observation clock starts.

### ISO 27001 gap analysis → certification roadmap

- Auditor produces a Statement of Applicability and risk treatment plan.
- 12-month implementation roadmap with monthly milestones.
- **Definition of done**: Roadmap signed off. <30 Annex A controls open.

### Penetration test

- External firm (HackerOne or Cobalt). Scope: API, web, mobile, IoT ingestion.
- Fix critical/high findings within the 4-week window.
- **Definition of done**: Pen-test report shows zero unresolved critical/high findings.

### Enterprise-scale performance hardening

- Load test target: 500 concurrent users, 50K assets, 10K open WOs (vs. SMB 50/5K/1K in Sprint 5).
- Add Postgres read replicas if needed.
- Partition `audit_log` and `meter_reading` by month.
- **Definition of done**: K6 test green at enterprise scale with p99 < 2s.

---

## Month 8 (Weeks 29–32): Global Expansion

**Goal**: Open LATAM + EMEA markets. Multi-region deployment.

### Locales: French, Portuguese

- `apps/web/src/locales/{fr,pt}.json` — professional translation.
- Mobile i18next config additions.
- **Definition of done**: All five non-English locales (TE, HI, ES, FR, PT) cover 100% of UI strings.

### Multi-currency completion

- `currency_master` and `exchange_rate` entities already exist. Wire daily fetch from openexchangerates.org.
- Invoice generation in tenant's preferred currency with conversion footnote.
- **Definition of done**: A Brazil-region tenant runs reports in BRL.

### GDPR + CCPA compliance

- Data export: `GET /api/v1/users/me/export` returns all data the user touches.
- Data deletion: `DELETE /api/v1/users/me` — soft-delete + 30-day grace + hard-delete.
- Cookie consent banner on marketing pages.
- **Definition of done**: A GDPR data subject access request fulfils in <72h via the export endpoint.

### Multi-region deployment

- DigitalOcean droplets in Bangalore (existing) + Frankfurt + Singapore.
- DNS routing: `<tenant>.region.aiagentechx.com` with region pinned per tenant.
- **Definition of done**: A Frankfurt-region tenant's data never leaves the EU (verified via access logs).

---

## Month 9 (Weeks 33–36): Academy + Community + SOC 2 Type 2 Mid-Check

**Goal**: Self-serve enablement shortens sales cycle. Community signals product maturity. Compliance trajectory on track.

### Public training academy

- Static site at `academy.aiagentechx.com` (Docusaurus or Mintlify).
- 6 courses: "MMS for supervisors", "Calibration compliance", "IoT setup", "Reporting", "AI features", "EHS workflows".
- Professionally-shot video tutorials (re-shoot the Vizag pilot training sessions).
- **Definition of done**: A new tenant self-onboards without sales support.

### Community forum (migration-ready)

- Discourse instance at `community.aiagentechx.com` for v1.
- **Critical architectural requirement**: Discourse sits behind a `ForumProvider` interface in `libs/community/`. All SSO, post sync, and category mapping go through the interface. Add a `community_thread_mapping` table that translates internal IDs ↔ provider IDs so URLs stay stable on future provider change.
- SSO from MMS via IAM JWT.
- Seed categories: Q&A, Feature requests, Integrations, India/India-tax issues.
- **Definition of done**: ≥50 questions posted by tenants in the first month. Swapping Discourse for a custom provider would be an adapter change, not a user-facing migration.

### SOC 2 Type 2 mid-point check

- Auditor reviews 6 months of evidence (months 4–9).
- **Definition of done**: No open major findings. On track for Type 2 issuance at month 16.

---

## Cross-cutting Concerns

| Concern | Plan |
|---|---|
| Hiring | Month 4: 1 backend (AI focus), 1 ML engineer, 1 SRE. Month 7: 1 enterprise AE. |
| Pricing | Month 4: introduce "Enterprise" tier (SOC 2 + SSO + dedicated region). Month 8: introduce per-region pricing. |
| Sales motion | Months 1–3 were founder-led pilots. Month 7 onward: SDR + AE motion targeting EU/LATAM mid-market. |
| Tech debt | Reserve 20% of each sprint. Specific: replace in-memory event bus with Kafka by month 6 (currently configurable but in-memory in pilots). |

---

## Decision Log

These are the non-obvious calls. Flagged so they can be revisited if assumptions change.

1. **Pluggable LLM abstraction from day one** — `libs/ai` ships with Claude/GPT/Gemini/Qwen/Mistral + generic OpenAI-compatible adapter. Selection per-tenant via `tenant_configs.aiProvider` and per-feature via feature flags. PII redaction, rate-limiting, cost tracking sit above the provider. Default = Claude Sonnet. **Rationale**: Indian enterprise buyers want vendor choice for data residency, cost, and existing-contract reasons. Open-source self-hosted models matter for security-sensitive sectors.

2. **Python sidecar for ML, not in-process Node** — mature scikit-learn / PyTorch ecosystem outweighs operational simplicity. Communicate via REST + Kafka events.

3. **SOC 2 AND ISO 27001 both committed, in parallel** — SOC 2 Type 1 month 7, Type 2 month 16; ISO 27001 gap analysis month 7, certification target month 18. ~70% control overlap means parallel adds ~15% extra audit effort, not 100%. **Rationale**: SOC 2 closes US enterprise; ISO 27001 closes EMEA + regulated Indian sectors (pharma, BFSI manufacturing).

4. **Discourse v1 behind a migration-ready adapter** — `ForumProvider` interface in `libs/community/`. SSO, post sync, category mapping all go through the interface. `community_thread_mapping` table for stable URLs across provider changes. **Rationale**: Discourse is good enough to launch quickly, but enterprise customers may demand a custom forum (branding, deep MMS integration, India data residency). Future swap is an adapter change, not a user migration.

5. **No IoT marketplace until month 12+** — sensor partner negotiations are heavy; first prove software economics in months 4–9.

---

## Verification Plan

End-to-end smoke that gates each month:

1. **Month 4**: `npm test` for `libs/ai` passes with all 6 provider adapters mocked. Swap `tenant_configs.aiProvider` from claude → openai → gemini → qwen and verify a sample `complete()` call works through each.
2. **Month 5**: Voice dictation → WO draft round-trip <3s on a real pilot device. Switch LLM provider mid-conversation via feature flag — output quality measured.
3. **Month 6**: Inject a simulated 4σ vibration anomaly → WO auto-created within 60s. EHS incident reported from mobile → appears in compliance report.
4. **Month 7**: SOC 2 Type 1 report received. ISO 27001 SoA approved. Pen-test passes with zero criticals/highs unresolved.
5. **Month 8**: French-locale tenant in Frankfurt region creates a WO; verify data stays in EU via Cloudflare access logs. Multi-currency report in BRL matches forex rate.
6. **Month 9**: ≥50 forum posts. A new tenant completes onboarding entirely from Academy content. SOC 2 Type 2 mid-check has no major findings.

---

## What Comes Next (Months 10–12+)

- SOC 2 Type 2 issuance (month 16).
- ISO 27001 certification (month 18).
- IoT marketplace exploration (month 12+).
- Industry-specific verticals: pharma 21 CFR Part 11 full implementation, food & beverage HACCP, automotive IATF 16949.
- API marketplace / app store for third-party integrations.
