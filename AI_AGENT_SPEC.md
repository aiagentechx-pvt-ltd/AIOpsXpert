# 🧠 MMS — AI Agent Vision & Roadmap

---

## Overview

**AIAgentechX** is the company. **MMS** (Maintenance Management System) is the core product — a real-time asset, maintenance, and workforce orchestration platform for regulated industries.

> **⚠️ STATUS: FUTURE ROADMAP** — This document describes the AI agent capabilities that will be evaluated and planned **after the core MMS product is complete**. The current MMS engines (`AssignmentEngine`, `WorkflowEngine`, `AuditEngine`) are rule-based, deterministic systems — not AI agents. AI/LLM capabilities will be layered on top of the completed core product. Nothing in this document should be implemented until the core MMS is production-ready and the team explicitly decides to proceed with AI features.

The architecture of MMS is designed to be **AI-ready** — clean domain engines behind interfaces make it straightforward to introduce AI-driven decision-making later without rewriting the core.

---

# 🎯 Agent Philosophy

```text
Agents AUGMENT human decision-making — they do NOT replace it.
Every autonomous action must be:
  1. Explainable (why did the agent decide this?)
  2. Auditable (full trail in audit log)
  3. Overrideable (supervisor can reverse any agent decision)
  4. Bounded (agents operate within defined guardrails)
```

---

# 🤖 Agent Types

---

## 1. Assignment Agent

**Purpose:** Intelligently assign work tasks to the optimal worker.

**Current Implementation:** `libs/assignment` → `AssignmentEngine`

**Capabilities:**

| Capability | Autonomous? | Escalation Trigger |
|---|---|---|
| Select lowest-load worker with required skill | ✅ Yes | Never |
| Select idle worker preferentially | ✅ Yes | Never |
| Allow cross-skill assignment | ⚠️ Only if `allowCrossSkill` is set | Supervisor approval required |
| Preempt a worker's current task for critical work | ⚠️ Only if supervisor-triggered | Always requires supervisor |
| Override assignment for a worker on break/leave | ❌ Never | Always escalate |

**Decision Factors:**

```text
1. Worker load score (weighted by task duration, priority, SLA pressure)
2. Worker idle status (active session with no open tasks)
3. Skill match (exact role match preferred, cross-skill as fallback)
4. SLA urgency (tasks closer to breach get priority)
5. Preemption eligibility (only for critical + supervisor-approved)
```

**Audit Trail:**

Every assignment decision produces an `AssignmentLog` entry containing:
- Selected worker and why
- Load scores for all candidates
- Whether worker was idle
- Whether preemption occurred
- Decision reason (human-readable)

---

## 2. SLA Monitoring Agent

**Purpose:** Proactively detect SLA risks and trigger alerts/escalations before breaches occur.

**Current Implementation:** `libs/workflow` → `WorkflowEngine.getSlaAlerts()`

**Capabilities:**

| Capability | Autonomous? | Action Taken |
|---|---|---|
| Detect 70% SLA threshold | ✅ Yes | Emit `SlaWarning` event, notify assigned worker |
| Detect 90% SLA threshold | ✅ Yes | Emit `SlaEscalation` event, notify supervisor |
| Detect 100% SLA breach | ✅ Yes | Emit `SlaBreached` event, mark task as breached, notify supervisor + manager |
| Auto-reassign on SLA risk | ⚠️ Proposed | Requires configuration + supervisor review |

**Future Enhancement — Predictive SLA:**

```text
Based on:
  - Historical task completion times per worker/role
  - Current worker load
  - Task complexity indicators

Predict whether SLA will be breached BEFORE 70% threshold.
Proactively suggest reassignment or resource allocation.
```

---

## 3. Workflow Orchestration Agent

**Purpose:** Manage work order lifecycle transitions and task generation intelligently.

**Current Implementation:** `libs/workflow` → `WorkflowEngine`

**Capabilities:**

| Capability | Autonomous? | Notes |
|---|---|---|
| Generate tasks from checklist template | ✅ Yes | Based on template + asset strategy |
| Enforce task dependency ordering | ✅ Yes | Topological sort with circular dependency detection |
| Calculate work order progress | ✅ Yes | Based on completed task ratio |
| Auto-complete work order when all tasks done | ✅ Yes | Status → Completed at 100% progress |
| Suggest optimal task execution order | 🔮 Future | Based on worker availability and asset proximity |

---

## 4. Anomaly Detection Agent (Future)

**Purpose:** Detect unusual patterns in maintenance data that indicate systemic issues.

**Status:** 🔮 Planned

**Capabilities:**

| Capability | Data Source | Output |
|---|---|---|
| Detect recurring breakdowns for same asset | Work order history | Alert + recommend preventive maintenance |
| Detect abnormal task completion times | Task actual duration vs estimate | Flag worker skill gaps or process issues |
| Detect assignment imbalance | Assignment logs | Recommend pool rebalancing |
| Detect SLA breach patterns | SLA alerts | Recommend SLA threshold adjustments |
| Detect integration failures | Integration logs | Recommend connector health actions |

---

## 5. Compliance Agent (Future)

**Purpose:** Ensure all regulatory requirements are met automatically.

**Status:** 🔮 Planned

**Capabilities:**

| Capability | Autonomous? | Action |
|---|---|---|
| Verify electronic signatures exist for approvals | ✅ Yes | Block approval without signature |
| Verify audit trail completeness | ✅ Yes | Alert if audit records are missing for state changes |
| Verify training records before assignment | 🔮 Future | Block assignment if worker lacks required certification |
| Generate compliance reports | 🔮 Future | Auto-generate GMP/GAMP5 documentation packages |

---

# 🔌 LLM Integration Points

---

## Where LLMs Add Value

| Use Case | Input | LLM Role | Output |
|---|---|---|---|
| **Maintenance Diagnosis** | Worker's fault description + asset history | Suggest probable root cause and repair steps | Diagnostic recommendation |
| **Work Order Summarization** | Work order + all task history + audit trail | Generate human-readable summary for supervisor | Natural language summary |
| **Inspection Report Generation** | Inspection items + remarks + photos | Generate structured compliance report | PDF/document |
| **Chatbot for Field Workers** | Worker question about procedure | Answer from SOPs and maintenance manuals | Conversational response |
| **Intelligent Search** | Free-text query about assets or work orders | Semantic search across maintenance history | Ranked results |

## LLM Integration Architecture

```text
Client (mobile/web)
    ↓
API Gateway
    ↓
Agent Service (apps/api/src/modules/agent/)
    ↓
Agent Engine (libs/agent/) ← Pure business logic, NO LLM SDK
    ↓
LLM Adapter (libs/llm-adapter/) ← Abstracts OpenAI/Anthropic/Gemini
    ↓
LLM Provider (external)
```

### Key Rules

1. **LLM calls are NEVER in the critical path** — assignment, transitions, and approvals work without LLM
2. **LLM adapter is behind an interface** — swappable between providers
3. **All LLM inputs/outputs are logged** — full audit trail
4. **LLM suggestions are NEVER auto-applied** — human must confirm
5. **LLM failures are gracefully degraded** — system continues working without AI features

---

# 🛡️ Agent Guardrails

---

## Decision Boundaries

```text
┌──────────────────────────────────────────────────┐
│  AUTONOMOUS (Agent decides, logs decision)       │
│  - Worker selection based on load/skill          │
│  - SLA alert emission                            │
│  - Progress calculation                          │
│  - Task dependency enforcement                   │
│  - Audit record creation                         │
├──────────────────────────────────────────────────┤
│  SUPERVISED (Agent recommends, human approves)   │
│  - Cross-skill assignment                        │
│  - Task preemption                               │
│  - Reassignment due to SLA risk                  │
│  - Work order approval                           │
│  - LLM-generated suggestions                     │
├──────────────────────────────────────────────────┤
│  FORBIDDEN (Agent cannot do)                     │
│  - Override supervisor decisions                 │
│  - Modify audit trail                            │
│  - Skip electronic signatures                   │
│  - Assign workers without active sessions        │
│  - Delete any data                               │
│  - Change tenant configuration                   │
└──────────────────────────────────────────────────┘
```

---

## Explainability

Every agent decision must produce a human-readable explanation:

```json
{
  "agentType": "assignment",
  "decision": "Assigned task to Rahim Uddin",
  "reasoning": "Rahim has the lowest load score (2.4) among 2 eligible mechanics. He is currently idle with an active session. No preemption was needed.",
  "alternatives": [
    { "worker": "Nadia Akter", "loadScore": 5.1, "reason": "Higher load, not idle" }
  ],
  "confidence": 0.95,
  "timestamp": "2026-05-01T10:00:00Z"
}
```

---

# 📊 Agent Observability

---

## Metrics to Track

| Metric | Purpose |
|---|---|
| Assignment accuracy (was reassignment needed?) | Measures agent quality |
| SLA prediction accuracy | Measures predictive capability |
| Average decision latency | Ensures agents don't slow down operations |
| Escalation rate | Measures how often humans override agents |
| LLM call latency + cost | Tracks AI operational cost |
| Agent error rate | Detects degradation |

## Dashboard

The supervisor dashboard should include an **Agent Performance** section showing:

- Assignment success rate (no reassignment within 1 hour)
- SLA breach prevention rate
- Average worker utilization (target: 70-85%)
- Agent decision history (filterable by type, outcome)

---

# 🗺️ Agent Roadmap

---

| Phase | Component | Status |
|---|---|---|
| **Core MMS (Current Focus)** | Assignment Engine (rule-based) | ✅ Implemented |
| **Core MMS (Current Focus)** | SLA Monitoring (threshold-based) | ✅ Implemented |
| **Core MMS (Current Focus)** | Workflow Orchestration (deterministic) | ✅ Implemented |
| **Core MMS (Current Focus)** | Audit & Compliance Engine | ✅ Implemented |
| **Core MMS (Current Focus)** | Integration & Event Architecture | ✅ Implemented |
| Post-Core — AI Phase 1 | Predictive SLA (ML-based) | 🔮 After core complete |
| Post-Core — AI Phase 1 | LLM Diagnosis Assistant | 🔮 After core complete |
| Post-Core — AI Phase 2 | Anomaly Detection | 🔮 After core complete |
| Post-Core — AI Phase 2 | Compliance Agent | 🔮 After core complete |
| Post-Core — AI Phase 2 | Intelligent Search | 🔮 After core complete |
| Post-Core — AI Phase 3 | Autonomous Preventive Maintenance Scheduling | 🔮 Vision |

---

# ⚠️ Anti-Patterns

* ❌ Agent makes irreversible decisions without human approval
* ❌ Agent operates without audit trail
* ❌ LLM output is auto-applied to production data
* ❌ Agent logic lives in controllers or framework services
* ❌ Agent depends on specific LLM provider (must be abstracted)
* ❌ Agent decisions are opaque (no explainability)
* ❌ System stops functioning if AI/LLM is unavailable
