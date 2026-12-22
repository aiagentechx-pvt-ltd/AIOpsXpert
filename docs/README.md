# Where the documents live

Read [`AGENTS.md`](../AGENTS.md) first. It names the rule files every change must follow.

| Kind | Where | Status |
| --- | --- | --- |
| Rules to read before every change | Repository root: `AGENTS.md` and the files it lists as required reading (`FEATURES.md`, `API_SPEC.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `TESTING_STRATEGY.md`, `AI_AGENT_SPEC.md`, `FRONTEND_RULES.md`, `BACKEND_RULES.md`, `DATABASE_RULES.md`), plus [`engineering/readability-guide.md`](engineering/readability-guide.md) | Binding |
| Rules to read when the change touches them | Repository root: `UI_RULES.md` and `AIOPSXPERT_FRONTEND_MANIFESTO.md` (screens), `ROLE_ASSIGNMENT_SPEC.md` (roles and assignment), `DEPLOYMENT.md` (deployment) | Binding |
| The plan: what to build next | The open GitHub issues, in the layered order of [ADR-0055](architecture/decisions/ADR-0055-delivery-discipline-architectural-freeze.md) | Current |
| What is built | [`FEATURES.md`](../FEATURES.md) | Current |
| Ideas not yet accepted | [`feature_graveyard.md`](../feature_graveyard.md) | Current |
| Architecture decisions | [`architecture/decisions/`](architecture/decisions/ADR-INDEX.md), with charters and design notes in [`architecture/`](architecture/) and [`iot-provisioning-flow.md`](iot-provisioning-flow.md) | Binding once accepted |
| Product and domain reference | [`product/aiopsxpert-spec.md`](product/aiopsxpert-spec.md) | Reference; an ADR, `AGENTS.md` or the code wins where they differ |
| Operating the system | [`runbooks/`](runbooks/README.md) | Current |
| Roadmap for June to November 2026 | [`roadmap/months-4-9.md`](roadmap/months-4-9.md) | Historical; its horizon has ended |
| Audits and assessments from May 2026 | [`audits/`](audits/) | Historical snapshots; they do not describe the current status |
| Market, competitors and marketing | [`business/`](business/) | Background; not engineering rules |
| Engineering write-ups | [`case-studies/`](case-studies/index.md) | Background |

**Status:** *Binding* must be followed. *Current* is kept up to date and can be trusted. *Reference* and *Background* are for context and lose to anything binding. *Historical* was true when written and is not maintained.

Do not add plans, sprint notes or session transcripts to the repository. A plan is an issue; a decision is an ADR.
