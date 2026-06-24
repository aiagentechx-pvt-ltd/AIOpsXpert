# ADR-0011 — Shared Population-Prior ML Models (Not Per-Tenant)

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** Every ML model used for anomaly detection, failure prediction, asset health sub-components, or industrial telemetry interpretation
- **Related:** [ADR-0012](ADR-0012-anomaly-detection-methodology.md), [ADR-0013](ADR-0013-asset-health-score.md), [ADR-0014](ADR-0014-ml-training-pipeline.md), [project_ml_architecture](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/project_ml_architecture.md)

---

## Context

ML for industrial telemetry has a natural temptation: "train a model per tenant for their data." This intuition is wrong for three reasons:

1. **Operational hell.** N tenants → N models to retrain, N artefacts to version, N rollback paths, N monitoring dashboards. Even at 50 tenants this is unsustainable; at 500 it is impossible.
2. **Cold-start failure.** A new tenant has no data on day one. Per-tenant models produce nothing or garbage until weeks of data accumulate. Customers churn before they see value.
3. **Discarded signal.** A centrifugal pump in factory A and one in factory B share more behaviour than they differ. Per-tenant training throws away the population signal that would otherwise let us detect a pump bearing failure within days of a new tenant onboarding.

The right framing: **tenant identity is a feature, not a partition.**

## Decision

### One shared model artefact per (asset_class, reading_type)

Models are partitioned by **asset class and reading type** (`centrifugal_pump.vibration_rms`, `induction_motor.current_amps`, `compressor.discharge_pressure`), not by tenant. One artefact per partition is deployed; every tenant uses the same artefact.

`tenantId` is passed as an input feature so the model can learn tenant-specific deltas without forking the artefact.

### Hierarchical Bayesian / population-prior structure

The shared model is structured as a hierarchical model:

- **Population prior** — learned across all tenants for the asset class. Captures the universal behaviour of "what a healthy centrifugal pump's vibration distribution looks like."
- **Tenant posterior** — updates the prior as a specific tenant's data accumulates. A heavy-data tenant's posterior diverges meaningfully from the prior; a new tenant's posterior is essentially the prior.
- **Cold start solved by construction:** a brand-new tenant gets sensible outputs from day one because the prior is informative.

Implementation: hierarchical Bayesian regression (PyMC / NumPyro) for the formal version, or a much simpler "population baseline + per-tenant EWMA delta" approximation for v1 — both satisfy the architectural requirement.

### Tenant-specific fine-tunes are exceptions, not the rule

A tenant gets a fine-tune only when their posterior diverges meaningfully from the population prior — operationalised as `KL(posterior || prior) > threshold` for a sustained window. Such overrides are tracked in `tenant_model_override` and require approval; they are not granted by default.

### Tenant isolation at inference time

Tenant isolation is **not** a model-level concern. The inference path always passes `tenantId`, and the model uses it as an input feature; read-time tenant isolation is enforced by repositories (per [ADR-0006](ADR-0006-tenant-isolation.md)). The model server has no notion of "tenant database" — it is a single inference endpoint.

### Operational checklist before shipping any ML model

- [ ] Single artefact per (asset_class, reading_type)? Not per tenant?
- [ ] Cold-start case (new tenant, no data) produces sensible output? Verified with a hold-out tenant?
- [ ] Rollback procedure is "deploy previous artefact"? One step?
- [ ] One Grafana dashboard covers all tenants?
- [ ] Inference path passes `tenantId` as a feature, not a partition?
- [ ] If a tenant override exists, is it tracked in `tenant_model_override` and approved?

### Exception: tenant-supplied custom models

Some enterprise customers will arrive with their own pre-trained models or want to provide tenant-specific training data sets they consider sensitive. This is supported via the `tenant_model_override` mechanism, treated as a per-tenant overlay on the shared artefact (not as a parallel model server). Out-of-scope for v1; placeholder in roadmap.

## Alternatives considered

- **Per-tenant model training.** Operationally infeasible past 20 tenants. Cold-start failure. Discards population signal. Rejected.
- **One global model with no tenant feature.** Loses tenant-specific behaviour entirely (a tenant in a humid coastal plant has different baselines than a desert plant). Rejected.
- **One global model with tenant as a categorical feature only.** Better than no tenant feature, worse than hierarchical priors because new tenants get the global average instead of a class-aware prior. Acceptable as a v1 simplification but flagged for upgrade.

## Consequences

**Positive**
- Operational simplicity: one artefact to deploy, monitor, version, roll back.
- Cold-start solved: new tenants get value on day one.
- Population signal preserved: rare failures observed in one tenant inform predictions for all.
- Inference cost scales with traffic, not with tenant count.

**Negative / Costs**
- Tenant-specific behaviour requires either fine-tune exceptions or hierarchical priors — both more complex than per-tenant training.
- A single bad model deploy affects all tenants simultaneously. Mitigated by staged rollout (canary on a subset of tenants) and one-click rollback.
- Bayesian posterior approximations require more ML maturity than off-the-shelf sklearn. v1 uses simpler approximations.

## Enforcement

- Code review: any deploy that produces N artefacts for N tenants is rejected.
- MLflow experiment naming: `<asset_class>.<reading_type>` only, no tenant in the experiment name.
- Operational alert: more than one active artefact per (asset_class, reading_type) triggers an on-call ping.

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised shared population-prior ML architecture as ADR. |
