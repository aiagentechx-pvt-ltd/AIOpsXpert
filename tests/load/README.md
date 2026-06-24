# Load Tests — AIOpsXpert

These [K6](https://k6.io) scripts validate the API under Indian SMB factory scale.

## Prerequisites

```bash
# macOS
brew install k6

# Linux
sudo gpg -k && sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg \
  --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" \
  | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update && sudo apt-get install k6

# Windows
winget install k6 --source winget
```

## Scripts

| Script | Purpose | Gate |
|---|---|---|
| `smb-scale.k6.js` | Steady 50-VU mixed journeys + 30 WO creates/min | p99 < 2s, error rate < 0.5% |
| `iot-ingest.k6.js` | 1 000 IoT readings/min (TimescaleDB ingest) | p99 < 500ms, error rate < 1% |

## Running

```bash
# Set the target API
export BASE_URL=https://staging.aiagentechx.com/api/v1
export TENANT_ID=tenant-vizag-pilot
export API_TOKEN=$(cat .local-token)

# SMB scale test (12 min total)
k6 run tests/load/smb-scale.k6.js \
  -e BASE_URL=$BASE_URL \
  -e TENANT_ID=$TENANT_ID \
  -e API_TOKEN=$API_TOKEN \
  --out json=results/smb-scale-$(date +%Y%m%d).json

# IoT ingest (5 min)
k6 run tests/load/iot-ingest.k6.js \
  -e BASE_URL=$BASE_URL \
  -e TENANT_ID=$TENANT_ID
```

## Interpreting results

```
✓ http_req_duration.............: p(99)=834ms   ← must be < 2000ms
✓ error_rate....................: 0.03%          ← must be < 0.5%
✓ dashboard_duration............: p(95)=210ms   ← must be < 800ms (cached)
```

A threshold breach prints `FAIL` and exits with code 99 — the CI pipeline
treats this as a failing step and blocks the production deploy.

## Adding to CI

```yaml
# .github/workflows/load.yml
- name: Run SMB scale load test
  run: |
    k6 run tests/load/smb-scale.k6.js \
      -e BASE_URL=${{ secrets.STAGING_API_URL }}/api/v1 \
      -e TENANT_ID=tenant-ci-load \
      -e API_TOKEN=${{ secrets.CI_LOAD_TOKEN }}
```
