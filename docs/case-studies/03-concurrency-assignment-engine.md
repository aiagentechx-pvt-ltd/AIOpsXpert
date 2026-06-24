# Case Study: Hardening the Assignment Engine Against Double-Booking

## The Challenge
In a massive industrial facility or logistics hub, hundreds of breakdown tickets can be generated per hour via automated IoT sensors (MES/SCADA integrations). Dispatching workers efficiently is critical, but in high-concurrency environments, race conditions frequently occur. If the automated assignment algorithm tries to dispatch a worker to two different critical tasks simultaneously, or if a human supervisor manually assigns a ticket milliseconds before the automated system does, it results in "double-booking"—wasting worker capacity and delaying urgent repairs.

## The AIAgentechX Solution: Capacity Checking & Pessimistic Locks
We engineered our `AssignmentEngine` as a pure deterministic engine protected by database-level concurrency locks to guarantee mathematical certainty in dispatching.

### Core Architecture
1. **The `maxConcurrentTasks` Filter:** Before the engine even attempts to calculate load scores (based on SLA priority, estimated duration, and worker skill level), it aggressively filters the candidate pool. Any worker who is currently active on their maximum allowed simultaneous tasks (default: 3) is instantly purged from the eligibility matrix.
2. **Optimistic Versioning & Pessimistic Dispatch:** The underlying infrastructure leverages `SELECT FOR UPDATE` patterns during the exact moment of assignment. If the task state mutates mid-flight, the system instantly throws a `AlreadyAssignedError`.
3. **Inventory Blocker Integration:** The engine goes beyond worker capacity. It checks the material state. If a task is flagged as `WaitingForParts`, the engine throws a `TaskBlockedError` and refuses to assign a human worker until the integration layer confirms the WMS (Warehouse Management System) has received the spare parts.

### Technical Implementation Highlight
By isolating the `AssignmentEngine` into a pure, framework-agnostic TypeScript library (`libs/assignment`), we achieved 100% unit test coverage on dispatch logic without needing to mock complex database ORMs. The engine throws highly specific, domain-level errors (`WorkerAtCapacityError`, `NoEligibleWorkerError`) that the NestJS API layer maps gracefully to HTTP 409 Conflict responses for the frontend.

## Business Value Delivered
* **Zero Worker Overload:** Prevents dispatcher chaos and ensures workers are never overwhelmed by invisible background assignments.
* **Intelligent Routing:** By explicitly blocking assignments for tasks lacking inventory, we eliminated "empty trip" inefficiencies where mechanics arrive at a machine but cannot perform the repair.
* **High Throughput:** The engine can evaluate hundreds of workers against dozens of tasks per second with absolute concurrency safety.
