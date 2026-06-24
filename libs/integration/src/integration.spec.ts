import { describe, expect, it } from 'vitest';
import {
  DataMapping,
  Integration,
  IntegrationAuthType,
  IntegrationProtocol,
  StandardEventType
} from '@aiopsxpert/domain';
import { InMemoryEventBus } from '@aiopsxpert/event-bus';
import { IntegrationOrchestrator, MappingEngine } from './index';

describe('MappingEngine', () => {
  it('maps and transforms inbound payload fields', () => {
    const engine = new MappingEngine();
    const output = engine.apply(
      { asset: { serial: 'pump-9' }, tenantId: 'tenant_a' },
      [
        {
          id: 'map_1',
          tenantId: 'tenant_a',
          integrationId: 'int_1',
          sourceField: 'asset.serial',
          targetField: 'asset.serialNumber',
          transformationRule: 'uppercase'
        }
      ]
    );

    expect(output).toEqual({ asset: { serialNumber: 'PUMP-9' } });
  });
});

describe('IntegrationOrchestrator', () => {
  it('logs inbound events and publishes to the event bus without direct DB writes', async () => {
    const bus = new InMemoryEventBus();
    const orchestrator = new IntegrationOrchestrator(bus);
    const integration: Integration = {
      id: 'int_mes',
      tenantId: 'tenant_a',
      systemName: 'MES',
      type: 'inbound',
      protocol: IntegrationProtocol.Webhook,
      authType: IntegrationAuthType.ApiKey,
      config: {},
      isActive: true
    };
    const mappings: DataMapping[] = [
      {
        id: 'map_1',
        tenantId: 'tenant_a',
        integrationId: 'int_mes',
        sourceField: 'line',
        targetField: 'lineId'
      }
    ];

    const log = await orchestrator.handleInbound({
      integration,
      eventType: StandardEventType.DowntimeDetected,
      sourcePayload: { line: 'L1' },
      mappings,
      correlationId: 'corr_1'
    });

    expect(log.status).toBe('success');
    expect(bus.list()).toHaveLength(1);
    expect(bus.list()[0].payload).toEqual({ lineId: 'L1' });
  });
});
