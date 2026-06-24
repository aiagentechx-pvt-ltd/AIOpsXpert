# Runbook: Event Bus Lag

**Severity**: P1 — Degraded (notifications delayed, PM triggers stalled)  
**Owner**: On-call engineer  
**Escalation**: After 30 min if consumer lag keeps growing

---

## Symptoms

- Work order assignment notifications not delivered (WhatsApp / push)
- PM work orders not auto-created on schedule
- Automation rules not firing
- Kafka consumer lag metric rising (if using Kafka)
- Logs show repeated `EventBus: handler error` or `consumer group lag` warnings

---

## Which event bus is deployed?

Check `libs/event-bus/src/index.ts` and the `EVENT_BUS` provider in `app.module.ts`.

- **In-memory** (`InMemoryEventBus`): restarts clear the queue. Skip to Step 3.
- **Kafka** (`KafkaEventBus`): follow Steps 1-5.

---

## Steps (Kafka)

### 1. Check consumer group lag (2 min)

```bash
# From any Kafka broker or client container
kafka-consumer-groups.sh \
  --bootstrap-server $KAFKA_BROKER \
  --describe \
  --group mms-api-consumers

# High LAG column (>1000) on a topic = stalled consumer
```

### 2. Check for poison-pill messages (5 min)

```bash
# Read from the stalled partition's current offset
kafka-console-consumer.sh \
  --bootstrap-server $KAFKA_BROKER \
  --topic domain-events \
  --partition <PARTITION_ID> \
  --offset <CURRENT_OFFSET> \
  --max-messages 5

# If a message causes a parse error on every retry, it is a poison pill
```

Resolve poison pill — skip it:

```bash
# Advance the consumer group offset past the bad message
kafka-consumer-groups.sh \
  --bootstrap-server $KAFKA_BROKER \
  --group mms-api-consumers \
  --topic domain-events \
  --partition <PARTITION_ID> \
  --reset-offsets \
  --to-offset <NEXT_GOOD_OFFSET> \
  --execute
```

### 3. Restart the API consumer (2 min)

```bash
docker compose restart api
# or
pm2 restart mms-api
```

Watch logs for consumer re-join:
```bash
docker compose logs -f api | grep -E "(consumer|EventBus)"
```

### 4. If lag persists — scale consumers (5 min)

For Kafka, add a second API instance (consumers in the same group distribute partitions):

```bash
docker compose up -d --scale api=2
```

### 5. Verify recovery

```bash
# Trigger a work-order-assigned event manually
curl -X POST https://<domain>/api/v1/tasks/<taskId>/assign \
  -H "Authorization: Bearer $TEST_JWT" \
  -d '{"userId":"<userId>"}'

# Watch for notification delivery in logs
docker compose logs -f api | grep "NotificationSubscriber"
```

---

## Steps (In-memory bus)

The in-memory bus loses all queued events on restart. If lag is observed:

1. Check if any `EventBus.publish()` call is throwing synchronously and killing the subscriber loop.
2. Search logs: `grep "EventBus handler error" <log-file>`
3. Restart the API; in-memory events from before restart are permanently lost.
4. File a migration task to switch to Kafka for durable event delivery if recurrence > 1/month.

---

## Post-incident

1. Confirm all stalled PM schedules ran: `GET /api/v1/pm/schedules?status=OVERDUE`.
2. Trigger manual auto-generation if needed: `POST /api/v1/pm/auto-generate`.
3. Add consumer-lag alert to monitoring (threshold: lag > 500 for 5 min → PagerDuty).
