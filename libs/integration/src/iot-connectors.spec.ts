import { describe, it, expect } from 'vitest';
import {
  ModbusTcpConnector,
  MqttSparkplugBConnector,
  VendorRestConnector,
  IOT_READING_EVENT,
} from './iot-connectors';

describe('ModbusTcpConnector', () => {
  it('translates register reads into per-metric events', async () => {
    const connector = new ModbusTcpConnector({ sourceSystem: 'Schneider Modbus Gateway' });
    const events = (await connector.handleInbound({
      tenantId: 'tenant-a',
      deviceId: 'gw-1',
      assetId: 'asset-1',
      polledAt: '2026-05-20T12:00:00.000Z',
      registers: [
        { name: 'active_power_kw', address: 3054, value: 234, scale: 0.1, unit: 'kW' },
        { name: 'voltage', address: 3028, value: 415, unit: 'V' },
      ],
    })) as any[];

    expect(events).toHaveLength(2);
    expect(events[0].eventType).toBe(IOT_READING_EVENT);
    expect(events[0].payload.readingType).toBe('active_power_kw');
    expect(events[0].payload.value).toBeCloseTo(23.4, 2);
    expect(events[0].payload.unit).toBe('kW');
    expect(events[1].payload.value).toBe(415);
    expect(events[0].payload.idempotencyKey).toBe('gw-1:3054:2026-05-20T12:00:00.000Z');
  });

  it('skips registers without a numeric value', async () => {
    const connector = new ModbusTcpConnector();
    const events = (await connector.handleInbound({
      tenantId: 't', deviceId: 'd', assetId: 'a', polledAt: '2026-05-20T12:00:00.000Z',
      registers: [
        { name: 'voltage', value: 'NaN' },
        { name: 'power', value: 100 },
      ],
    })) as any[];
    expect(events).toHaveLength(1);
    expect(events[0].payload.readingType).toBe('power');
  });

  it('throws when payload is missing identifiers', async () => {
    const connector = new ModbusTcpConnector();
    await expect(connector.handleInbound({ registers: [] } as any)).rejects.toThrow();
  });
});

describe('MqttSparkplugBConnector', () => {
  it('builds idempotency keys from the Sparkplug sequence number', async () => {
    const connector = new MqttSparkplugBConnector();
    const events = (await connector.handleInbound({
      tenantId: 't1',
      deviceId: 'edge-A',
      assetId: 'asset-1',
      seq: 142,
      timestamp: '2026-05-20T12:00:00.000Z',
      metrics: [
        { name: 'active_power_kw', value: 50.2, unit: 'kW' },
        { name: 'vibration_rms', value: 0.4 },
      ],
    })) as any[];

    expect(events).toHaveLength(2);
    expect(events[0].payload.idempotencyKey).toBe('edge-A:142:active_power_kw');
    expect(events[1].payload.idempotencyKey).toBe('edge-A:142:vibration_rms');
  });

  it('falls back to per-metric timestamp when seq is missing', async () => {
    const connector = new MqttSparkplugBConnector();
    const events = (await connector.handleInbound({
      tenantId: 't', deviceId: 'd', assetId: 'a',
      metrics: [
        { name: 'pwr', value: 1, timestamp: '2026-05-20T12:00:00.000Z' },
      ],
    })) as any[];
    expect(events[0].payload.idempotencyKey).toBe('d:2026-05-20T12:00:00.000Z:pwr');
  });
});

describe('VendorRestConnector', () => {
  it('extracts readings using a configurable JSONPath mapping (single object)', async () => {
    const connector = new VendorRestConnector(
      {
        tenantId: 'header.tenant_id',
        deviceId: 'asset.gateway',
        assetId: 'asset.id',
        readingType: 'measurement.name',
        value: 'measurement.value',
        unit: 'measurement.unit',
        timestamp: 'measurement.recorded_at',
      },
      'Schneider EcoStruxure',
    );

    const events = (await connector.handleInbound({
      header: { tenant_id: 'tenant-a' },
      asset: { id: 'asset-1', gateway: 'gw-7' },
      measurement: { name: 'kw_total', value: 78.5, unit: 'kW', recorded_at: '2026-05-20T12:00:00.000Z' },
    })) as any[];

    expect(events).toHaveLength(1);
    expect(events[0].payload).toMatchObject({
      tenantId: 'tenant-a',
      deviceId: 'gw-7',
      assetId: 'asset-1',
      readingType: 'kw_total',
      value: 78.5,
      sourceSystem: 'Schneider EcoStruxure',
    });
  });

  it('handles batched arrays of readings', async () => {
    const connector = new VendorRestConnector(
      {
        tenantId: 'tenantId', deviceId: 'deviceId', assetId: 'assetId',
        readingType: 'type', value: 'value',
      },
      'Siemens MindSphere',
    );

    const events = (await connector.handleInbound({
      readings: [
        { tenantId: 't', deviceId: 'd', assetId: 'a1', type: 'p', value: 10 },
        { tenantId: 't', deviceId: 'd', assetId: 'a2', type: 'p', value: 20 },
        { tenantId: 't', deviceId: 'd', assetId: 'a3', type: 'p', value: 'bad' }, // dropped
      ],
    })) as any[];

    expect(events).toHaveLength(2);
    expect(events.map((e) => e.payload.assetId)).toEqual(['a1', 'a2']);
  });
});
