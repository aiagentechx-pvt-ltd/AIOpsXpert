import { describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import { AlertAction, ConditionOperator, ConditionThreshold, SensorAlert, SensorReading } from '@aiopsxpert/domain';
import { ConditionAutomationEngine, HealthScoreCalculator, ThresholdEvaluator } from '@aiopsxpert/iot';
import { MetricsService } from '../../common/metrics/metrics.service';
import { IoTIngestionService } from './iot-ingestion.service';

describe('IoTIngestionService', () => {
  // A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  const threshold: ConditionThreshold = {
    id: 'threshold-1',
    tenantId: 'tenant-a',
    assetId: 'asset-7',
    readingType: 'temperature',
    warningValue: 70,
    criticalValue: 90,
    operator: ConditionOperator.GreaterThan,
    sustainedDurationMinutes: 0,
    action: AlertAction.CreateWorkOrder,
  };

  const readingOverThreshold: SensorReading = {
    id: 'reading-1',
    tenantId: 'tenant-a',
    deviceId: 'device-1',
    assetId: 'asset-7',
    readingType: 'temperature',
    value: 95,
    unit: 'C',
    timestamp: new Date('2026-12-29T06:00:00Z'),
    quality: 'good',
  };

  it('#317 TC1 an alert is saved with a plain uuid', async () => {
    const saveAlert = vi.fn(async (alert: SensorAlert) => alert);
    const service = new IoTIngestionService(
      stub({ bulkInsert: vi.fn(), findByAsset: vi.fn().mockResolvedValue([]) }),
      stub({ findByAsset: vi.fn().mockResolvedValue([threshold]) }),
      stub({ save: saveAlert }),
      stub() /* healthRepo */,
      stub({ detectAnomalies: vi.fn() }),
      stub({ publish: vi.fn() }),
      new ConditionAutomationEngine(),
      new HealthScoreCalculator(),
      new ThresholdEvaluator(),
      new MetricsService(),
    );

    await service.processReadings('tenant-a', [readingOverThreshold]);

    expect(saveAlert).toHaveBeenCalledTimes(1);
    const [alert] = saveAlert.mock.calls[0];
    expect(isUuid(alert.id)).toBe(true);
    expect(alert).toMatchObject({ tenantId: 'tenant-a', assetId: 'asset-7', severity: 'critical', reading: 95 });
  });
});
