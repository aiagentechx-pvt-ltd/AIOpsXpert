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

### Symptoms
- Subscription activation webhook not received; tenant plan stays on free tier after payment.
- Logs: `BillingService: invalid Razorpay signature` or no webhook log at all.

### Steps

1. **Check Razorpay Dashboard → Webhooks → Event Log** for delivery attempts.

2. **Verify webhook URL** is publicly reachable:
   ```bash
   curl -I https://<domain>/billing/webhook/razorpay
   # Expect 405 (GET not allowed) — proves the endpoint is live
   ```

3. **Verify secret** matches what's in Razorpay Dashboard → Webhooks → Secret:
   ```bash
   echo $RAZORPAY_WEBHOOK_SECRET | wc -c  # non-zero
   ```

4. **Manually activate subscription** if a pilot customer is blocked:
   ```sql
   UPDATE subscriptions SET status = 'ACTIVE', plan_id = '<plan_id>' WHERE id = '<sub_id>';
   UPDATE tenant_configs SET plan_tier = 'GROWTH' WHERE tenant_id = '<tenant_id>';
   ```
   File an incident note; revert if the webhook eventually arrives.

5. Trigger Razorpay to retry: Webhooks → Event Log → select event → "Retry".

---

## Post-incident

- Confirm DLQ dead-item count returns to 0 after recovery.
- Add/update the connector's expected heartbeat interval in monitoring.
- If a connector fails more than twice per week, review the retry/backoff config in `libs/integration/src/connector-reliability.ts`.
