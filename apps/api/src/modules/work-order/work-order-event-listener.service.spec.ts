import { describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import { EventBus, IntegrationEvent, StandardEventType, WorkOrder, WorkOrderAsset, WorkOrderRepository } from '@aiopsxpert/domain';
import { WorkflowEngine } from '@aiopsxpert/workflow';
import { WorkOrderEventListenerService } from './work-order-event-listener.service';

describe('WorkOrderEventListenerService', () => {
  // A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  const oeeBreach = stub<IntegrationEvent>({
    tenantId: 'tenant-a',
    eventType: StandardEventType.OeeThresholdBreached,
    payload: { assetId: 'asset-7', siteId: 'site-1', consecutiveShifts: 3, averageOee: 52.4, threshold: 65 }
  });

  it('#139 TC2 work-order module rows get uuid ids: asset link of a work order raised by low OEE', async () => {
    const handlers = new Map<string, (event: IntegrationEvent) => Promise<void>>();
    const eventBus: Partial<EventBus> = {
      subscribe: (eventType, handler) => {
        handlers.set(eventType, handler);
      }
    };
    const saveWorkOrderAsset = vi.fn(async (link: WorkOrderAsset) => link);
    const workOrderRepo: Partial<WorkOrderRepository> = { saveWorkOrder: vi.fn(async (workOrder: WorkOrder) => workOrder), saveWorkOrderAsset };
    const listener = new WorkOrderEventListenerService(stub(eventBus), stub(workOrderRepo), new WorkflowEngine(), stub() /* aiSuggestionService */);
    listener.onModuleInit();

    await handlers.get(StandardEventType.OeeThresholdBreached)?.(oeeBreach);

    expect(isUuid(saveWorkOrderAsset.mock.calls[0][0].id)).toBe(true);
  });
});
