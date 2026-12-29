import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  EventBus,
  IntegrationEvent,
  StandardEventType,
  WorkOrder,
  WorkOrderAsset,
  WorkOrderRepository,
} from '@aiopsxpert/domain';
import { WorkflowEngine } from '@aiopsxpert/workflow';
import { AiSuggestionService } from '../ai-suggestions/ai-suggestion.service';
import { WorkOrderEventListenerService } from './work-order-event-listener.service';

describe('WorkOrderEventListenerService', () => {
  // A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  const oeeBreach = stub<IntegrationEvent>({
    tenantId: 'tenant-a',
    eventType: StandardEventType.OeeThresholdBreached,
    payload: { assetId: 'asset-7', siteId: 'site-1', consecutiveShifts: 3, averageOee: 52.4, threshold: 65 },
  });

  const predictedRisk = stub<IntegrationEvent>({
    tenantId: 'tenant-a',
    eventType: StandardEventType.PredictiveRiskDetected,
    payload: { assetId: 'asset-7', siteId: 'site-1', risk: { probabilityOfFailure: 0.9 } },
  });

  function listening() {
    const handlers = new Map<string, (event: IntegrationEvent) => Promise<void>>();
    const eventBus: Partial<EventBus> = {
      subscribe: (eventType, handler) => {
        handlers.set(eventType, handler);
      },
    };
    const saveWorkOrder = vi.fn(async (workOrder: WorkOrder) => workOrder);
    const saveWorkOrderAsset = vi.fn(async (link: WorkOrderAsset) => link);
    const propose = vi.fn<AiSuggestionService['propose']>();
    const workOrderRepo: Partial<WorkOrderRepository> = { saveWorkOrder, saveWorkOrderAsset };
    const listener = new WorkOrderEventListenerService(
      stub(eventBus),
      stub(workOrderRepo),
      new WorkflowEngine(),
      stub({ propose }) /* aiSuggestionService */,
    );
    listener.onModuleInit();

    const receive = async (event: IntegrationEvent) => handlers.get(event.eventType)?.(event);
    return { receive, saveWorkOrder, saveWorkOrderAsset, propose };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('#139 TC2 work-order module rows get uuid ids: asset link of a work order raised by low OEE', async () => {
    const { receive, saveWorkOrderAsset } = listening();

    await receive(oeeBreach);

    expect(isUuid(saveWorkOrderAsset.mock.calls[0][0].id)).toBe(true);
  });

  it('#484 TC2 the site of a predicted risk is passed on', async () => {
    const { receive, propose } = listening();

    await receive(predictedRisk);

    expect(propose).toHaveBeenCalledOnce();
    expect(propose.mock.calls[0][0].payload).toMatchObject({ assetId: 'asset-7', siteId: 'site-1' });
  });

  it('#484 TC2 the site of a low OEE is passed on', async () => {
    const { receive, saveWorkOrder } = listening();

    await receive(oeeBreach);

    expect(saveWorkOrder.mock.calls).toEqual([[expect.objectContaining({ siteId: 'site-1' })]]);
  });

  it.each<{ event: StandardEventType; payload: IntegrationEvent['payload'] }>([
    { event: StandardEventType.PredictiveRiskDetected, payload: { assetId: 'asset-7' } },
    { event: StandardEventType.PredictiveRiskDetected, payload: { assetId: 'asset-7', siteId: '' } },
    { event: StandardEventType.OeeThresholdBreached, payload: { assetId: 'asset-7' } },
    { event: StandardEventType.OeeThresholdBreached, payload: { assetId: 'asset-7', siteId: '' } },
  ])(
    '#484 TC3 $event without a site creates nothing: $payload',
    async ({ event, payload }) => {
      const warn = vi.spyOn(Logger.prototype, 'warn');
      const { receive, saveWorkOrder, propose } = listening();

      await receive(stub<IntegrationEvent>({ tenantId: 'tenant-a', eventType: event, payload }));

      expect(saveWorkOrder).not.toHaveBeenCalled();
      expect(propose).not.toHaveBeenCalled();
      expect(warn.mock.calls).toEqual([[expect.stringMatching(/asset-7 .*tenant-a/)]]);
    },
  );
});
