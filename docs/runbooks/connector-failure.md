# Runbook: Connector Failure (WhatsApp / Tally / Modbus / Razorpay)

**Severity**: P1 (WhatsApp, Razorpay) / P2 (Tally, Modbus)  
**Owner**: On-call engineer  
**Escalation**: After 1 hour for P1; 4 hours for P2

---

## Detection

The `ConnectorReliabilityService` in `apps/api/src/modules/integration/` emits a `WARN` log when a connector's heartbeat goes stale (default: 5 min silence = stale):

```
[ConnectorReliabilityService] Connector "whatsapp" is STALE — last beat: ..., failures: 3
```

API endpoint to check live status:
```bash
curl https://<domain>/api/v1/integration/connector-status \
  -H "Authorization: Bearer $ADMIN_JWT"
```

DLQ dead-item count signals repeated delivery failures:
```bash
curl https://<domain>/api/v1/integration/dlq/dead \
  -H "Authorization: Bearer $ADMIN_JWT"
```

---

## WhatsApp Cloud API failure

### Symptoms
- Tasks assigned but technician receives no WhatsApp message.
- Logs: `MetaWhatsAppProvider: HTTP 401` or `403` or `429`.

### Steps

1. **Verify token validity** (Meta tokens expire every 60 days):
   ```bash
   curl -s "https://graph.facebook.com/v19.0/me?access_token=$WHATSAPP_API_KEY" | jq .
   ```
   If `"error": { "code": 190 }` → token expired. Generate a new System User token from Meta Business Manager and update `WHATSAPP_API_KEY` in the API environment.

2. **Check rate limits (429)**:
   - Back off for 1 hour.
   - DLQ will automatically retry queued messages with exponential backoff.

3. **Verify phone number ID**:
   ```bash
   echo $WHATSAPP_PHONE_ID
   # Should match the number registered in Meta Business Manager
   ```

4. **Restart API** after env update; heartbeat should recover within 5 min.

---

## Tally ERP connector failure

### Symptoms
- Completed WO costs not appearing as journal vouchers in Tally.
- Logs: `TallyConnector: ECONNREFUSED` or `XML parse error`.

### Steps

1. **Check Tally is running** on the customer's LAN and the Tally XML Gateway is listening:
   ```bash
   curl http://<tally-host>:9000 -d '<ENVELOPE><HEADER><TALLYREQUEST>Export Data</TALLYREQUEST></HEADER></ENVELOPE>'
   ```

2. **Check network path** — the MMS API reaches Tally via a site-to-site VPN or local agent. Verify VPN tunnel is up:
   ```bash
   ping <tally-host>
   ```

3. If Tally is unreachable, items land in the DLQ and will be retried for up to 1 hour automatically. No manual action needed unless the outage exceeds DLQ retention.

4. Once connectivity is restored, the DLQ poller (`ConnectorDlq.poll()`) will re-deliver automatically. Monitor logs:
   ```bash
   docker compose logs -f api | grep -i tally
   ```

---

## Modbus / OPC-UA sensor connector failure

### Symptoms
- `meter_reading` hypertable stops receiving new rows.
- Power-consumption dashboard shows stale data (last reading > 15 min ago).
- Logs: `ModbusTcpConnector: connect ECONNREFUSED <device-ip>:502`

### Steps

1. **Ping device**:
   ```bash
   ping <modbus-device-ip>
   # If unreachable — physical / network fault at factory. Contact site engineer.
   ```

2. **Check connector config** in `libs/integration/src/connectors/modbus.connector.ts` — verify IP, port (default 502), unit ID.

3. **Restart connector** (reconnect happens automatically on next poll cycle — default: 30s). If stuck, restart the API.

4. **Backfill**: Modbus data is not buffered at the device side. Gaps in `meter_reading` are permanent once the connection window passes. Log the gap duration for the audit trail.

---

## Razorpay webhook failure

Razorpay sends its events to two addresses of the API. Each address acts only on its own events:

| Address | Events it acts on | What it changes |
|---|---|---|
| `/billing/webhook/razorpay` | `subscription.activated` | The tenant's subscription becomes active. |
| `/billing/webhook/razorpay` | `subscription.cancelled` | The subscription is cancelled and the tenant moves to the free tier. |
| `/payments/webhook/razorpay` | `payment.captured`, `order.paid` | The payment becomes completed and its invoice paid. |

Both check the signature of every event with the same setting, `RAZORPAY_WEBHOOK_SECRET`.

### Symptoms
- A tenant stays on the free tier after paying for a subscription.
- An invoice payment stays pending. That is normal until its event arrives.
- The API log has `request completed` lines with one of the two addresses and status 401, or no line for them at all.
- The API does not start, and logs `[Boot] Missing required environment variables` with `RAZORPAY_WEBHOOK_SECRET`. In production the setting is required once `RAZORPAY_KEY_ID` is set.

### Steps

1. **Check Razorpay Dashboard → Webhooks** for delivery attempts, and check that the webhook is still enabled. Razorpay tries a failed event again for 24 hours and then disables the webhook.

2. **Send an event without a signature.** Run the line for the address that has the problem. It changes nothing. `<api-url>` is the public address of the API; behind the repository's `nginx.conf` it is `https://<domain>/api`:
   ```bash
   curl -s -X POST <api-url>/payments/webhook/razorpay -H 'Content-Type: application/json' -d '{}'
   curl -s -X POST <api-url>/billing/webhook/razorpay -H 'Content-Type: application/json' -d '{}'
   # Expect "code":"UNAUTHORIZED" and one of the messages in step 3.
   # No answer, or one that is not JSON from the API: check the domain and the proxy.
   ```

3. **Find the cause** by the `message` in that answer. The API log has the same message, after `POST <address> - UNAUTHORIZED:`.

   | Address | Setting is missing | Signature is wrong or missing |
   |---|---|---|
   | `/payments/webhook/razorpay` | `Webhook is not configured` | `Invalid signature` |
   | `/billing/webhook/razorpay` | `Razorpay webhook received but RAZORPAY_WEBHOOK_SECRET is not configured — refusing to process an unverifiable payload.` | `Invalid Razorpay webhook signature` |

   - **Setting is missing:** set `RAZORPAY_WEBHOOK_SECRET` in `.env` and start the API with it: `docker compose up -d api`. (`docker compose restart` keeps the old settings.) The payments address also logs `RAZORPAY_WEBHOOK_SECRET is not set: every Razorpay webhook request is rejected`.
   - **Signature is wrong:** this answer is normal in step 2, because that event has no signature. Look in the API log for the same message at the times of Razorpay's own delivery attempts. If it is there, the setting differs from the secret in Razorpay Dashboard → Webhooks. Make them the same and start the API again as above. If it is not there, the signature is not the cause: go on with step 4.

4. **Send the event again from the Razorpay dashboard.** Razorpay's guide is [Replay Webhook Events](https://razorpay.com/docs/webhooks/replay-events). If Razorpay disabled the webhook, enable it first. This is the way to finish a pending payment. Never mark a payment or an invoice as paid by hand in the database.

5. **Check the result.** An event with a correct signature is answered with status 201, even when the API changes nothing. If nothing changed after a 201, check that the event went to the right address and is in the table at the top. Then:
   - **Payment:** compare the order id in the event with the payment's `reference_number`. If they differ, sending the event again does not help: report it to the development team.
   - **Subscription:** the event must name the tenant in `notes.tenantId`. Then check the plan that was saved. If it is not the plan in the event, report it to the development team.

6. **Manually activate subscription** if a pilot customer is blocked:
   ```sql
   -- The plans to choose from
   SELECT id, name, tier FROM subscription_plans WHERE is_active;

   -- The API reads the first row
   SELECT id, plan_id, status, current_period_end FROM tenant_subscriptions
   WHERE tenant_id = '<tenant_id>' AND deleted_at IS NULL
   ORDER BY current_period_end DESC;
   ```
   - **No plan:** stop here and report it to the development team.
   - **No row:** ask the customer to open the billing page. That creates a row on the free plan. Then run the `SELECT` again.

   Write the old `plan_id` and `status` of the first row in an incident note, and change that row only. Run this with `ROLLBACK` first, and with `COMMIT` when the last `SELECT` shows what you want:
   ```sql
   BEGIN;
   UPDATE tenant_subscriptions SET status = 'active', plan_id = '<plan_id>'
   WHERE tenant_id = '<tenant_id>' AND id = '<subscription_id>';
   SELECT id, plan_id, status, current_period_end FROM tenant_subscriptions
   WHERE tenant_id = '<tenant_id>' AND deleted_at IS NULL
   ORDER BY current_period_end DESC;
   ROLLBACK;
   ```
   A `subscription.activated` event that arrives later saves the plan again. Look at the first row after it: if `plan_id` is not the plan you chose, repeat this step and report it to the development team. After a `subscription.cancelled` event, leave the row as it is.

---

## Post-incident

- Confirm DLQ dead-item count returns to 0 after recovery.
- Add/update the connector's expected heartbeat interval in monitoring.
- If a connector fails more than twice per week, review the retry/backoff config in `libs/integration/src/connector-reliability.ts`.
