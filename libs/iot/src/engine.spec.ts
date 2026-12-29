import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import { AlertAction, ConditionOperator, ConditionThreshold } from '@aiopsxpert/domain';
import { HealthScoreCalculator, MqttIngestHandler } from './engine';

const PAYLOAD = {
  deviceId: 'device-1',
  assetId: 'asset-7',
  metrics: [
    { name: 'temperature', value: 71 },
    { name: 'vibration', value: 4 },
    { name: 'pressure', value: 2 },
  ],
};

const TEMPERATURE_THRESHOLD: ConditionThreshold = {
  id: 'threshold-1',
  tenantId: 'tenant-a',
  assetId: 'asset-7',
  readingType: 'temperature',
  warningValue: 70,
  criticalValue: 90,
  operator: ConditionOperator.GreaterThan,
  sustainedDurationMinutes: 0,
  action: AlertAction.Notify,
};

describe('MqttIngestHandler', () => {
  it('#318 TC1 each reading of a payload has its own plain uuid and the given tenant', () => {
    const readings = new MqttIngestHandler().parse(PAYLOAD, 'tenant-a');

    expect(readings.map((reading) => reading.tenantId)).toEqual(['tenant-a', 'tenant-a', 'tenant-a']);
    expect(readings.every((reading) => isUuid(reading.id))).toBe(true);
    expect(new Set(readings.map((reading) => reading.id)).size).toBe(3);
  });

  it.each([
    { payload: 'an empty list of metrics', content: { ...PAYLOAD, metrics: [] } },
    { payload: 'no list of metrics', content: { deviceId: 'device-1', assetId: 'asset-7' } },
    { payload: 'nothing', content: undefined },
  ])('#318 TC3 a payload with $payload gives no readings', ({ content }) => {
    expect(new MqttIngestHandler().parse(content, 'tenant-a')).toEqual([]);
  });
});

describe('HealthScoreCalculator', () => {
  it('#318 TC2 a health score has a plain uuid', () => {
    const readings = new MqttIngestHandler().parse(PAYLOAD, 'tenant-a');

    const score = new HealthScoreCalculator().calculate(readings, [TEMPERATURE_THRESHOLD]);

    expect(isUuid(score.id)).toBe(true);
    // 100 less 20 for one warning: a temperature of 71 is over 70.
    expect(score).toMatchObject({ tenantId: 'tenant-a', assetId: 'asset-7', score: 80 });
  });
});
