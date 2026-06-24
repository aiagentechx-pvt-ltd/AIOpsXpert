/**
 * AIOpsXpert — SMB Scale Load Test
 *
 * Simulates an Indian SMB factory at operating scale:
 *   - 50 concurrent users (supervisors + field technicians)
 *   - 5K assets, 1K open work orders
 *   - 30 WO creates/min sustained for 10 minutes
 *
 * Pass / Fail thresholds (gates the CI deploy step):
 *   - p99 response time < 2 000 ms
 *   - Error rate < 0.5%
 *   - Dashboard p95 < 800 ms (cached endpoint)
 *
 * Run:
 *   k6 run tests/load/smb-scale.k6.js \
 *     -e BASE_URL=http://localhost:3333/api/v1 \
 *     -e TENANT_ID=tenant-pilot-001 \
 *     -e API_TOKEN=<jwt>
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// ─── Custom metrics ──────────────────────────────────────────────────────────

const errorRate = new Rate('error_rate');
const dashboardTrend = new Trend('dashboard_duration', true);
const woCreateTrend = new Trend('wo_create_duration', true);
const assetListTrend = new Trend('asset_list_duration', true);
const woListTrend = new Trend('wo_list_duration', true);
const woCreateCount = new Counter('wo_creates_total');

// ─── Test configuration ──────────────────────────────────────────────────────

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3333/api/v1';
const TENANT_ID = __ENV.TENANT_ID || 'tenant-load-test';
const API_TOKEN = __ENV.API_TOKEN || 'test-token';

export const options = {
  scenarios: {
    // Ramp to 50 VUs, hold 10 minutes, ramp down
    steady_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 50 },   // ramp up
        { duration: '10m', target: 50 },   // hold
        { duration: '1m', target: 0 },     // ramp down
      ],
      gracefulRampDown: '30s',
    },
    // Separate scenario: 30 WO creates/min = 0.5/s for each of 60 total
    wo_create_rate: {
      executor: 'constant-arrival-rate',
      rate: 30,
      timeUnit: '1m',
      duration: '10m',
      preAllocatedVUs: 10,
      maxVUs: 20,
      startTime: '1m', // start after ramp-up
    },
  },
  thresholds: {
    // Global p99 < 2s
    http_req_duration: ['p(99)<2000'],
    // Error rate < 0.5%
    error_rate: ['rate<0.005'],
    // Dashboard hits cache: p95 < 800 ms
    dashboard_duration: ['p(95)<800'],
    // WO create should be < 1.5s
    wo_create_duration: ['p(99)<1500'],
    // WO list < 1s
    wo_list_duration: ['p(95)<1000'],
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const headers = {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${API_TOKEN}`,
  'x-tenant-id': TENANT_ID,
};

function rnd(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const WO_PRIORITIES = ['low', 'medium', 'high', 'critical'];
const WO_TYPES = ['corrective', 'maintenance', 'inspection'];

// ─── Scenarios ────────────────────────────────────────────────────────────────

/** Default function — used by steady_load scenario. */
export default function () {
  const vu = __VU;

  // Distribute load across typical user journeys
  const journey = vu % 5;

  if (journey === 0) {
    supervisorDashboardJourney();
  } else if (journey === 1) {
    workOrderListJourney();
  } else if (journey === 2) {
    assetBrowseJourney();
  } else if (journey === 3) {
    fieldTechnicianJourney();
  } else {
    pmScheduleJourney();
  }

  sleep(rnd(1, 3));
}

/** WO creates — driven by constant-arrival-rate scenario. */
export function wo_create_rate() {
  createWorkOrder();
}

// ─── Journey functions ────────────────────────────────────────────────────────

function supervisorDashboardJourney() {
  group('Supervisor: dashboard + recent WOs', () => {
    const dashRes = http.get(`${BASE_URL}/dashboard`, { headers });
    dashboardTrend.add(dashRes.timings.duration);
    const ok = check(dashRes, {
      'dashboard 200': (r) => r.status === 200,
      'dashboard has metrics': (r) => {
        try { return JSON.parse(r.body).metrics !== undefined; } catch { return false; }
      },
    });
    errorRate.add(!ok);

    sleep(0.5);

    const woRes = http.get(`${BASE_URL}/work-orders?status=in_progress&limit=20`, { headers });
    woListTrend.add(woRes.timings.duration);
    const woOk = check(woRes, { 'wo list 200': (r) => r.status === 200 });
    errorRate.add(!woOk);
  });
}

function workOrderListJourney() {
  group('WO list + detail', () => {
    const listRes = http.get(`${BASE_URL}/work-orders?limit=50`, { headers });
    woListTrend.add(listRes.timings.duration);
    const ok = check(listRes, { 'wo list 200': (r) => r.status === 200 });
    errorRate.add(!ok);

    if (ok) {
      try {
        const body = JSON.parse(listRes.body);
        const items = body.data ?? body ?? [];
        if (items.length > 0) {
          const id = items[rnd(0, Math.min(items.length - 1, 9))].id;
          const detailRes = http.get(`${BASE_URL}/work-orders/${id}`, { headers });
          check(detailRes, { 'wo detail 200': (r) => r.status === 200 || r.status === 404 });
        }
      } catch (_) { /* body may not parse */ }
    }
  });
}

function assetBrowseJourney() {
  group('Asset browse + search', () => {
    const res = http.get(`${BASE_URL}/assets?limit=50`, { headers });
    assetListTrend.add(res.timings.duration);
    const ok = check(res, { 'assets 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });
}

function fieldTechnicianJourney() {
  group('Field tech: assigned WOs + update', () => {
    const res = http.get(`${BASE_URL}/work-orders?status=assigned&limit=10`, { headers });
    const ok = check(res, { 'assigned wo 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });
}

function pmScheduleJourney() {
  group('PM schedules list', () => {
    const res = http.get(`${BASE_URL}/preventive-maintenance/schedules?limit=20`, { headers });
    const ok = check(res, { 'pm schedules 200': (r) => r.status === 200 });
    errorRate.add(!ok);
  });
}

function createWorkOrder() {
  group('Create work order', () => {
    const payload = JSON.stringify({
      title: `Load test WO ${Date.now()}`,
      type: WO_TYPES[rnd(0, WO_TYPES.length - 1)],
      priority: WO_PRIORITIES[rnd(0, WO_PRIORITIES.length - 1)],
      siteId: 'site-load-test',
      description: 'Generated by K6 load test — safe to delete',
    });

    const res = http.post(`${BASE_URL}/work-orders`, payload, { headers });
    woCreateTrend.add(res.timings.duration);
    woCreateCount.add(1);

    const ok = check(res, {
      'wo create 201': (r) => r.status === 201 || r.status === 200,
    });
    errorRate.add(!ok);
  });
}
