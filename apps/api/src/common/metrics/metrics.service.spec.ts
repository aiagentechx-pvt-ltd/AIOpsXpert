import { describe, expect, it } from 'vitest';
import { MetricsService } from './metrics.service';

describe('MetricsService', () => {
  it('exposes the five industrial metric names', async () => {
    const svc = new MetricsService();
    svc.ingestionRate.inc({ tenant: 't1', protocol: 'mqtt' });
    svc.droppedMessages.inc({ reason: 'invalid' });
    svc.queueBacklog.set({ queue: 'event_bus' }, 7);
    svc.heartbeatLoss.set({ device: 'd1' }, 1);
    await svc.timeInference({ tenant: 't1', feature: 'anomaly' }, async () => 'ok');

    const out = await svc.metrics();
    expect(out).toContain('mms_iot_ingestion_total');
    expect(out).toContain('mms_inference_latency_seconds');
    expect(out).toContain('mms_queue_backlog');
    expect(out).toContain('mms_dropped_messages_total');
    expect(out).toContain('mms_device_heartbeat_loss');
  });

  it('timeInference records a duration on success', async () => {
    const svc = new MetricsService();
    const result = await svc.timeInference({ tenant: 't', feature: 'f' }, async () => {
      await new Promise((r) => setTimeout(r, 5));
      return 42;
    });
    expect(result).toBe(42);
    const out = await svc.metrics();
    expect(out).toMatch(/mms_inference_latency_seconds_count\{[^}]*tenant="t"[^}]*\} 1/);
  });
});
