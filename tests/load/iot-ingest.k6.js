/**
 * AIOpsXpert — IoT Ingest Load Test
 *
 * Validates the TimescaleDB ingest pipeline can handle 1 000 readings/min
 * from a simulated Modbus/MQTT device fleet.  This is the hard constraint
 * stated in the 90-day plan.
 *
 * Run:
 *   k6 run tests/load/iot-ingest.k6.js \
 *     -e BASE_URL=http://localhost:3333/api/v1 \
 *     -e TENANT_ID=tenant-pilot-001 \
 *     -e DEVICE_COUNT=20
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('iot_error_rate');
const ingestTrend = new Trend('iot_ingest_duration', true);
const ingestCounter = new Counter('iot_readings_sent');

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3333/api/v1';
const TENANT_ID = __ENV.TENANT_ID || 'tenant-load-test';
const DEVICE_COUNT = parseInt(__ENV.DEVICE_COUNT || '20');

export const options = {
  scenarios: {
    // Constant rate: 1 000 readings/min = ~16.7/s
    iot_ingest: {
      executor: 'constant-arrival-rate',
      rate: 1000,
      timeUnit: '1m',
      duration: '5m',
      preAllocatedVUs: 30,
      maxVUs: 60,
    },
  },
  thresholds: {
    iot_error_rate: ['rate<0.01'],          // < 1% errors
    iot_ingest_duration: ['p(99)<500'],     // ingest must be fast
    iot_readings_sent: ['count>4000'],      // at least 4K readings in 5 min
  },
};

const headers = {
  'Content-Type': 'application/json',
  'x-tenant-id': TENANT_ID,
  'x-hmac-signature': 'test-sig', // production would be real HMAC
};

export default function () {
  const deviceId = `device-${(__VU % DEVICE_COUNT) + 1}`;
  const value = 10 + Math.random() * 90; // 10–100 kW simulated power reading

  const payload = JSON.stringify({
    deviceId,
    readings: [
      {
        metric: 'active_power_kw',
        value: parseFloat(value.toFixed(2)),
        timestamp: new Date().toISOString(),
        unit: 'kW',
      },
    ],
  });

  const res = http.post(`${BASE_URL}/iot/readings/webhook`, payload, { headers });
  ingestTrend.add(res.timings.duration);
  ingestCounter.add(1);

  const ok = check(res, {
    'iot ingest 200 or 201': (r) => r.status === 200 || r.status === 201 || r.status === 202,
  });
  errorRate.add(!ok);
}
