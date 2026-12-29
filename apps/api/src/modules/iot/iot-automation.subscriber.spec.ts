import { describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  Asset,
  AutomationActionType,
  AutomationRule,
  AutomationTriggerEvent,
  EventBus,
  IntegrationEvent,
  StandardEventType,
  WorkOrder,
  WorkOrderAsset,
} from '@aiopsxpert/domain';
import { AutomationEngine, WorkflowEngine } from '@aiopsxpert/workflow';
import { IotAutomationSubscriber } from './iot-automation.subscriber';

describe('IotAutomationSubscriber', () => {
  // A test double has only what the path under test uses; T comes from the parameter it is passed to, or is written out.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  const ruleThatCreatesWorkOrder: AutomationRule = {
    id: 'rule-1',
    tenantId: 'tenant-a',
    name: 'Too hot',
    isActive: true,
    triggerEvent: AutomationTriggerEvent.IotThresholdBreach,
    conditions: [],
    actions: [{ type: AutomationActionType.CreateWo, config: {} }],
    createdBy: 'user-1',
    createdAt: new Date('2026-12-01T00:00:00Z'),
    executionCount: 0,
  };

  const alertOfAsset7 = stub<IntegrationEvent>({
    tenantId: 'tenant-a',
    eventType: 'SensorAlertTriggered',
    payload: {
      alert: {
        assetId: 'asset-7',
        deviceId: 'device-1',
        alertType: 'ThresholdBreach',
        severity: 'critical',
        reading: 95,
        threshold: 90,
      },
    },
  });

  /** Subscribes with one matching rule and one asset, `asset-7`, which belongs to `assetTenantId`. */
  function subscribeWithAssetOf(assetTenantId: string) {
    const handlers = new Map<string, (event: IntegrationEvent) => Promise<void>>();
    const publish = vi.fn<EventBus['publish']>();
    const eventBus: Partial<EventBus> = {
      subscribe: (eventType, handler) => {
        handlers.set(eventType, handler);
      },
      publish,
    };
    const findAsset = vi.fn(async (tenantId: string, id: string) =>
      tenantId === assetTenantId && id === 'asset-7' ? stub<Asset>({ id, tenantId, siteId: 'site-1' }) : null,
    );
    const saveWorkOrder = vi.fn(async (workOrder: WorkOrder) => workOrder);
    const saveWorkOrderAsset = vi.fn(async (link: WorkOrderAsset) => link);
    const subscriber = new IotAutomationSubscriber(
      stub(eventBus),
      stub({ findByTenant: vi.fn().mockResolvedValue([ruleThatCreatesWorkOrder]) }),
      stub({ saveWorkOrder, saveWorkOrderHistory: vi.fn(), saveWorkOrderAsset }),
      stub({ findById: findAsset }),
      new AutomationEngine(),
      new WorkflowEngine(),
    );
    subscriber.onModuleInit();
    const receiveAlert = async () => handlers.get('SensorAlertTriggered')?.(alertOfAsset7);
    return { receiveAlert, findAsset, saveWorkOrder, saveWorkOrderAsset, publish };
  }

  it('#317 TC2 a work order from an alert is linked to the asset with a plain uuid and announced once', async () => {
    const { receiveAlert, saveWorkOrder, saveWorkOrderAsset, publish } = subscribeWithAssetOf('tenant-a');

    await receiveAlert();

    expect(saveWorkOrderAsset).toHaveBeenCalledTimes(1);
    const [link] = saveWorkOrderAsset.mock.calls[0];
    const workOrderId = saveWorkOrder.mock.calls[0][0].id;
    expect(isUuid(link.id)).toBe(true);
    expect(link).toMatchObject({ tenantId: 'tenant-a', workOrderId, assetId: 'asset-7' });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-a', eventType: StandardEventType.WorkOrderCreated }),
    );
  });

  it('#317 TC3 an asset outside the tenant of the alert creates no work order', async () => {
    const { receiveAlert, findAsset, saveWorkOrder, saveWorkOrderAsset, publish } = subscribeWithAssetOf('tenant-b');

    await receiveAlert();

    expect(findAsset).toHaveBeenCalledWith('tenant-a', 'asset-7');
    expect(saveWorkOrder).not.toHaveBeenCalled();
    expect(saveWorkOrderAsset).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
});
