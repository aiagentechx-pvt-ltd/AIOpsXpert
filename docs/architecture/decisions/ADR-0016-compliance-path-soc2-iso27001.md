# ADR-0016 — Compliance Path: SOC 2 + ISO 27001 in Parallel

- **Status:** Accepted
- **Date:** 2026-05-26
- **Scope:** Platform-level compliance commitments and the architectural decisions they impose
- **Related:** [SECURITY.md](../../../SECURITY.md), [ADR-0001](ADR-0001-regulated-process-workflow.md), [ADR-0006](ADR-0006-tenant-isolation.md), [ADR-0007](ADR-0007-observability-contract.md), [project_compliance_commitments](../../../C%3A/Users/USER/.claude/projects/d--Personal-my-start-up-aiopsxpert/memory/project_compliance_commitments.md)

---

## Context

Enterprise GTM for AIOpsXpert targets regulated industries: pharma, manufacturing, BFSI manufacturing, defence-adjacent. Two compliance frameworks come up in every enterprise procurement conversation:

- **SOC 2** — US-origin attestation, table stakes for any SaaS selling to mid-market and enterprise. Type 1 is a point-in-time design audit; Type 2 is a 9-12-month observation window.
- **ISO 27001** — international certification, often required by EMEA buyers and increasingly by Indian regulated sectors. Certification audit, three-year cycle.

The two frameworks overlap ~70% on controls (access control, encryption, logging, vendor management, incident response). Running them in parallel adds ~15% audit effort vs. doing only one — far cheaper than sequentially.

Doing neither is not an option. Doing only SOC 2 closes US deals but loses EMEA. Doing only ISO 27001 loses US enterprise mid-market.

Concurrently, pharma + life-sciences customers require **21 CFR Part 11** compliance for electronic records and signatures (already addressed in [ADR-0001](ADR-0001-regulated-process-workflow.md)). 21 CFR Part 11 is enforced at the feature level (audit trails, e-signatures, validation), not by attestation. SOC 2 / ISO 27001 do not replace 21 CFR Part 11 — they complement it.

## Decision

### Both SOC 2 and ISO 27001 are committed deliverables

Both are on the roadmap, with the following timeline:

| Milestone | Month | Deliverable |
| --- | --- | --- |
| Security engineer / vCISO engaged | 4 | Headcount in place |
| ISMS documentation drafted | 5–6 | Policies, procedures, risk register |
| Penetration test #1 | 6–7 | External pen test before audit |
| **SOC 2 Type 1 audit window** | **7 (week 25–28)** | Type 1 report issued |
| ISO 27001 gap analysis | 7 (parallel) | Outstanding controls mapped |
| ISO 27001 Stage 1 audit | 12 | Documentation review |
| ISO 27001 Stage 2 audit | 16 | On-site / virtual assessment |
| **SOC 2 Type 2 issuance** | **16** | 9-month observation window closes |
| **ISO 27001 certification** | **18** | Certificate issued |

### Architecture decisions imposed by both frameworks

These are already separate ADRs but are listed here to make the compliance traceability explicit. Each compliance criterion maps to an existing ADR.

| Criterion | SOC 2 ref | ISO 27001 ref | Implementing ADR |
| --- | --- | --- | --- |
| Logical access control | CC6.1, CC6.2 | A.9.1, A.9.2 | [ADR-0004](ADR-0004-iam-boundary.md), [ADR-0006](ADR-0006-tenant-isolation.md) |
| Encryption at rest + in transit | CC6.1, CC6.7 | A.10.1, A.13.1 | [ADR-0009](ADR-0009-ai-credential-architecture.md) (envelope encryption pattern is reused for all secrets) |
| Audit logging | CC7.2 | A.12.4 | [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 4, [ADR-0007](ADR-0007-observability-contract.md) |
| Tenant data isolation | CC6.1 | A.9.4 | [ADR-0006](ADR-0006-tenant-isolation.md) |
| Change management | CC8.1 | A.12.1 | Code review process, ADR process itself |
| Incident response | CC7.3, CC7.4 | A.16.1 | Runbooks in `docs/runbooks/`, on-call rotation |
| Vendor management | CC9.2 | A.15.1 | (Future) `docs/architecture/vendor-management.md` |
| Backup and recovery | A1.2 | A.12.3 | `docs/runbooks/db-failover.md` |
| Cryptographic key management | CC6.1 | A.10.1.2 | [ADR-0009](ADR-0009-ai-credential-architecture.md) envelope pattern, KMS / Vault migration before Month 7 |
| Data retention and disposal | CC6.5 | A.8.3 | [ADR-0001](ADR-0001-regulated-process-workflow.md) Decision 9 |

### Non-negotiable engineering posture during compliance windows

From Month 4 onwards, every architectural decision is evaluated against the matrix above. PRs introducing the following without an ADR superseding the relevant decision are rejected:

- Bypassing tenant filtering for any reason
- Logging without the five trace fields
- Storing secrets in plain `.env` files in production
- Adding endpoints that mutate data without producing an audit row
- Adding integrations without an entry in the vendor register

### Pen test and gap analysis cadence

- **Annual external pen test** during the Type 2 observation window and during ISO 27001 surveillance audits.
- **Quarterly internal gap-analysis** against both control sets; findings tracked in the same risk register.
- **Auto-generated control evidence** where possible (audit ledger queries, access review exports, deployment logs) to minimise audit-prep toil.

### Pharma overlay — 21 CFR Part 11

For pharma tenants, 21 CFR Part 11 compliance is mandatory in addition to SOC 2 / ISO 27001. The relevant architecture lives in:

- [ADR-0001](ADR-0001-regulated-process-workflow.md) — append-only audit ledger, e-signatures with identity-vs-approval split, definition versioning, evidence integrity
- Validation documentation per GAMP 5 (separate from this ADR; tracked in `docs/validation/`)

Non-pharma tenants benefit from the same architecture but do not require the validation paperwork.

### Air-gapped / data-residency variants

A subset of customers (defence-adjacent, certain Indian PSU pharma) require deployments with no outbound internet from the production cluster. Architecture must support this:

- All external dependencies (LLM providers, payment gateways, forum, OTel exporters) are behind interfaces (already ADR'd per [ADR-0008](ADR-0008-llm-provider-abstraction.md), [ADR-0015](ADR-0015-forum-provider-abstraction.md)) — air-gapped variants substitute on-prem adapters.
- No telemetry data leaves the cluster without explicit configuration.
- Documented variant deployment described in `docs/deployment/air-gapped.md` (to be authored).

## Alternatives considered

- **SOC 2 only.** Closes US deals; loses EMEA and many Indian regulated sectors. Rejected.
- **ISO 27001 only.** Closes EMEA; loses US enterprise mid-market who expect SOC 2. Rejected.
- **Sequential (SOC 2 first, ISO 27001 in year 2).** Adds 6+ months to the EMEA story. Audits run in parallel cheaply because ~70% of controls overlap. Rejected.
- **HIPAA / PCI-DSS.** Not in scope — AIOpsXpert is not handling PHI or cardholder data directly (Razorpay handles payments via tokenisation; pharma EHS does not handle patient records). Revisit if scope changes.

## Consequences

**Positive**
- Both major enterprise GTM gates clear by Month 18.
- Compliance considerations are designed in, not bolted on, by referencing this ADR from every other ADR.
- Pharma 21 CFR Part 11 layered on top without conflict.
- Future framework additions (NIST 800-53, FedRAMP) sit on the same architectural base.

**Negative / Costs**
- Compliance overhead is non-trivial: vCISO, pen tests, audit fees, documentation work. Budgeted from Month 4.
- Some "agile" patterns (one-off prod debugging, dev-prod shortcut deploys) are forbidden under the observation window — needs cultural buy-in.
- Auditor findings during Type 2 observation can affect product velocity if controls fail.

## Enforcement

- Every ADR header lists which SOC 2 / ISO 27001 controls it implements (forward action — add to existing ADRs in the next ADR-revision pass).
- Quarterly compliance review meeting on the founder calendar.
- Audit-evidence dashboards in Grafana for the most-checked controls (access reviews, log integrity, encryption coverage).

## Decision log

| Date | Author | Change |
| --- | --- | --- |
| 2026-05-26 | Founder + PM | Formalised dual-cert SOC 2 + ISO 27001 compliance commitment as ADR. |
