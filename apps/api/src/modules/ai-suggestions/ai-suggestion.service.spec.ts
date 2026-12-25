import {
  AiSuggestion,
  AiSuggestionPolicy,
  AiSuggestionPolicyRepository,
  AiSuggestionRepository,
  AiSuggestionType,
  TenantContext,
  WorkOrder,
  WorkOrderAsset,
  WorkOrderRepository
} from '@aiopsxpert/domain';
import { WorkflowEngine } from '@aiopsxpert/workflow';
import { validate as isUuid } from 'uuid';
import { describe, expect, it, vi } from 'vitest';
import { AiSuggestionService } from './ai-suggestion.service';

describe('AiSuggestionService rows it saves', () => {
  const workOrderSuggestion: AiSuggestion = {
    id: 'suggestion-1',
    tenantId: 'tenant-a',
    suggestionType: AiSuggestionType.CreateWorkOrder,
    sourceModelKey: 'bearing-wear-model',
    confidence: 0.8,
    payload: { siteId: 'site-1', title: 'Replace the bearing on loom 4', assetId: 'asset-7' },
    status: 'proposed',
    explanation: 'Vibration is rising',
    proposedAt: new Date(),
    version: 1
  };

  // A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  function serviceWith(doubles: {
    suggestionRepo?: Partial<AiSuggestionRepository>;
    policyRepo?: Partial<AiSuggestionPolicyRepository>;
    workOrderRepo?: Partial<WorkOrderRepository>;
  }): AiSuggestionService {
    return new AiSuggestionService(
      stub(doubles.suggestionRepo),
      stub(doubles.policyRepo),
      stub(doubles.workOrderRepo),
      stub(), // noteRepo
      stub({ publish: vi.fn() }), // eventBus
      new WorkflowEngine(),
      TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1' })
    );
  }

  it('#145 TC1 a recorded suggestion gets a uuid id', async () => {
    const saveSuggestion = vi.fn(async (suggestion: AiSuggestion) => suggestion);
    const service = serviceWith({
      suggestionRepo: { save: saveSuggestion },
      policyRepo: { findByType: vi.fn().mockResolvedValue(null) }
    });

    await service.propose({
      suggestionType: AiSuggestionType.FlagAssetHealth,
      sourceModelKey: 'bearing-wear-model',
      confidence: 0.8,
      payload: {},
      explanation: 'Vibration is rising'
    });

    expect(isUuid(saveSuggestion.mock.calls[0][0].id)).toBe(true);
  });

  it('#145 TC2 a new suggestion policy gets a uuid id', async () => {
    const savePolicy = vi.fn(async (policy: AiSuggestionPolicy) => policy);
    const service = serviceWith({
      policyRepo: { findByType: vi.fn().mockResolvedValue(null), save: savePolicy }
    });

    await service.updatePolicy({
      tenantId: 'tenant-a',
      suggestionType: AiSuggestionType.CreateWorkOrder,
      requiresApproval: true,
      minConfidenceForAuto: 1,
      expiryMinutes: 60,
      isActive: true
    });

    expect(isUuid(savePolicy.mock.calls[0][0].id)).toBe(true);
  });

  it('#145 TC3 a work order made from a suggestion links its asset with a uuid id', async () => {
    const saveWorkOrderAsset = vi.fn(async (link: WorkOrderAsset) => link);
    const service = serviceWith({
      suggestionRepo: {
        findById: vi.fn().mockResolvedValue(workOrderSuggestion),
        update: vi.fn().mockResolvedValue({ ...workOrderSuggestion, status: 'approved', version: 2 })
      },
      workOrderRepo: { saveWorkOrder: vi.fn(async (workOrder: WorkOrder) => workOrder), saveWorkOrderAsset }
    });

    await service.approve('suggestion-1', { expectedVersion: 1 });

    expect(isUuid(saveWorkOrderAsset.mock.calls[0][0].id)).toBe(true);
  });

  it('#145 TC4 a policy that names another tenant is saved under the signed-in tenant', async () => {
    const savePolicy = vi.fn(async (policy: AiSuggestionPolicy) => policy);
    const service = serviceWith({
      policyRepo: { findByType: vi.fn().mockResolvedValue(null), save: savePolicy }
    });

    await service.updatePolicy({
      tenantId: 'tenant-b',
      suggestionType: AiSuggestionType.CreateWorkOrder,
      requiresApproval: false,
      minConfidenceForAuto: 0,
      expiryMinutes: 60,
      isActive: true
    });

    expect(savePolicy.mock.calls[0][0].tenantId).toBe('tenant-a');
  });
});
