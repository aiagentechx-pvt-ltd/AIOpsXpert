# Event Bus Runbook

Owner: Platform / on-call. Last updated: 2026-05-21.

## What this covers

The domain event bus (Kafka in prod, in-memory in dev) and the Kafka → BullMQ bridge that translates events into background jobs.

## Boundary (DO NOT BLUR THIS)

| Concern | System | Why |
| --- | --- | --- |
| **Domain events**, fan-out, replay, multi-consumer | **Kafka** (`KafkaEventBus`) | Pub/sub semantics, durable log, consumer groups |
| **Task execution**, cron, retries, DLQ, priority | **BullMQ** (Phase 1/2 scheduler) | Single-consumer-per-job, repeatable, work queue |
| **Cron / scheduled work** | BullMQ ONLY — never Kafka | Kafka has no native scheduling primitive |
| **Cross-service domain events** | Kafka ONLY — never BullMQ | BullMQ job semantics break fan-out |

**Anti-pattern**: bridging a BullMQ job into a Kafka event so other services can react. If you want fan-out, publish a domain event from the *producer*; don't replicate from the worker.

## Backend selection

`apps/api/src/common/event-bus.module.ts` picks at boot:

```text
KAFKA_BROKERS=host1:9092,host2:9092   → KafkaEventBus
(unset)                               → InMemoryEventBus
```

Local dev / unit tests stay on the in-memory bus — no Kafka required.

## Kafka topology

### Topic naming

One topic per `StandardEventType`. Mapping lives in [libs/event-bus/src/index.ts](../../libs/event-bus/src/index.ts) `eventTopics`. Topic names use dot-notation: `workorder.created`, `task.completed`, `sla.breached`, ...

DLQ topics get the `.dlq` suffix: `workorder.created.dlq`.

### Consumer groups

One group per process role. Default: `mms-api` (override via `KAFKA_GROUP_ID`). Every replica joins the same group → Kafka rebalances partitions across replicas. At-most-one-consumer-per-partition per group.

Want a second independent consumer (e.g. an analytics tap that should NOT take from `mms-api`)? Run with a different `KAFKA_GROUP_ID` and you get an independent cursor.

### Delivery semantics

- **At-least-once**. The kafkajs handler returns successfully → offset commits. Throws → no commit, message re-delivered on next poll.
- **Handlers MUST be idempotent**. See [architecture/idempotency.md](../architecture/idempotency.md).
- **Poisoned messages**: after `KAFKA_MAX_HANDLER_RETRIES` (default 5) re-deliveries, the message is written to `<topic>.dlq` and the partition advances. Operator must replay from DLQ once the underlying bug is fixed.

### Topic auto-creation

kafkajs creates topics on first publish/subscribe if `auto.create.topics.enable=true` on the broker (the default for confluent/strimzi dev clusters). For production, **pre-create topics** with explicit partition + replication settings — auto-create gives you 1 partition, which caps your consumer parallelism.

Recommended for prod:
```bash
kafka-topics.sh --create --topic workorder.created --partitions 6 --replication-factor 3
kafka-topics.sh --create --topic workorder.created.dlq --partitions 1 --replication-factor 3
# Repeat for each StandardEventType in libs/event-bus/src/index.ts
```

## Kafka → BullMQ bridge

[apps/api/src/scheduler/kafka-bridge.service.ts](../../apps/api/src/scheduler/kafka-bridge.service.ts) is the canonical enterprise pattern: domain events fan out via Kafka; bridge converts subset into BullMQ jobs.

Active mappings (Phase 3):

| Kafka event | BullMQ job (on `integration-jobs`) | Priority | Rationale |
|---|---|---|---|
| `WorkOrderCreated` | `notification.send` | 5 (default) | New WO triggers Slack/email notification |
| `SlaBreached` | `escalation.notify` | 2 (urgent) | SLA breaches are time-critical |

**Idempotency**: jobId = `<jobName>:<eventId>`. Re-delivery from Kafka (after a rebalance) hits BullMQ's deterministic-jobId dedupe → enqueued exactly once.

**Trace propagation**: bridge calls `injectTraceContext()` so the BullMQ worker span links back to the event-bus consumer span across the Redis hop. Single trace, two services.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Subscriber silently misses events under Kafka | Consumer group not joined / topic not yet created | Check pod logs for `kafkajs` connect lines; verify topic exists via `kafka-topics.sh --list` |
| Same message re-delivers indefinitely | Handler throws on every attempt | Inspect `<topic>.dlq` once `KAFKA_MAX_HANDLER_RETRIES` is hit; fix bug + replay from DLQ |
| Bridge enqueues duplicate jobs | jobId derivation broken | Check that the same `IntegrationEvent.id` reaches the bridge; deterministic jobId should dedupe — verify in Bull Board "completed" by jobId |
| Pod shutdown takes 30+ seconds | Kafka consumer not draining | Confirm `app.enableShutdownHooks()` is called in main.ts; `EventBusModule.onApplicationShutdown` calls `bus.disconnect()` |
| Consumer rebalance storm | One pod stuck in a partition | Check that `KAFKA_GROUP_ID` is stable across pod restarts (don't include hostname) |

## DLQ replay procedure

```bash
# 1. Inspect the DLQ topic
kafka-console-consumer.sh --topic workorder.created.dlq --from-beginning --max-messages 10

# 2. Fix the underlying bug (handler / data shape / external dependency).

# 3. Replay from DLQ into the original topic
kafka-console-consumer.sh --topic workorder.created.dlq --from-beginning | \
  jq -r '.event' | \
  kafka-console-producer.sh --topic workorder.created

# 4. Truncate the DLQ once replay is verified
kafka-topics.sh --delete --topic workorder.created.dlq
kafka-topics.sh --create --topic workorder.created.dlq --partitions 1 --replication-factor 3
```

## Known gaps

- Schema registry not yet wired — events are JSON.stringify with `eventVersion: '1.0.0'`. Migration path: add Avro/Protobuf + Confluent Schema Registry when cross-service evolution requires it.
- No exactly-once semantics for the Kafka → BullMQ bridge. We get at-least-once Kafka + jobId-dedupe BullMQ, which collapses to effectively-once. True EOS would need Kafka transactions + 2PC, out of scope for now.
- Consumer lag metric isn't exposed yet — kafkajs `consumer.events` provides `BATCH_PROCESSED` we could pipe into `mms_queue_backlog{queue="kafka:<topic>"}` in Phase 4.
