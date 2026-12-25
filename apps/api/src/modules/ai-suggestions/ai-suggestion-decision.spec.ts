// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { ArgumentsHost, Type, ValidationPipe } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ApproveAiSuggestionRequest, RejectAiSuggestionRequest } from '@aiopsxpert/api-contracts';
import {
  AiSuggestion,
  AiSuggestionChange,
  AiSuggestionRepository,
  AiSuggestionType,
  TenantContext,
  VersionConflictError,
  WorkOrder,
} from '@aiopsxpert/domain';
import { WorkflowEngine } from '@aiopsxpert/workflow';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { AiSuggestionController } from './ai-suggestion.controller';
import { AiSuggestionService } from './ai-suggestion.service';

const SUGGESTION_ID = 'suggestion-1';

function proposedSuggestion(): AiSuggestion {
  return {
    id: SUGGESTION_ID,
    tenantId: 'tenant-a',
    suggestionType: AiSuggestionType.CreateWorkOrder,
    sourceModelKey: 'bearing-wear-model',
    confidence: 0.8,
    payload: { siteId: 'site-1', title: 'Replace the bearing on loom 4' },
    status: 'proposed',
    explanation: 'Vibration is rising',
    proposedAt: new Date('2026-12-20T08:00:00Z'),
    version: 1,
  };
}

/** Holds one suggestion and checks versions as the database repository does. */
class SingleSuggestionRepository implements AiSuggestionRepository {
  constructor(public stored: AiSuggestion) {}

  async findById(): Promise<AiSuggestion> {
    return this.stored;
  }

  async update(_tenantId: string, id: string, { expectedVersion, updates }: AiSuggestionChange): Promise<AiSuggestion> {
    if (this.stored.version !== expectedVersion) {
      throw new VersionConflictError('AiSuggestion', id, expectedVersion, this.stored.version);
    }
    this.stored = { ...this.stored, ...updates, version: expectedVersion + 1 };
    return this.stored;
  }

  async reopen(tenantId: string, id: string, expectedVersion: number): Promise<AiSuggestion> {
    return this.update(tenantId, id, {
      expectedVersion,
      updates: {
        status: 'proposed',
        workOrderId: undefined,
        decidedBy: undefined,
        decidedAt: undefined,
        decisionReason: undefined,
      },
    });
  }

  save = vi.fn();
  findByTenant = vi.fn();
  expireStale = vi.fn();
}

// A test double implements only the methods the path under test calls; the parameter it is passed to gives T.
function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
  return implemented as T;
}

/** The status and body the API answers with when a route throws. */
function answerTo(error: unknown): { status: number; body: unknown } {
  const answer = { status: 0, body: undefined as unknown };
  const response = {
    status(code: number) {
      answer.status = code;
      return this;
    },
    json(body: unknown) {
      answer.body = body;
    },
  };
  const host: ArgumentsHost = new ExecutionContextHost([{ method: 'POST', url: '/ai/suggestions' }, response]);
  new GlobalExceptionFilter().catch(error, host);
  return answer;
}

/** Validates a request body with the same options as the global pipe in main.ts. */
function validated<T>(requestClass: Type<T>, body: object): Promise<T> {
  return new ValidationPipe({ transform: true, whitelist: true }).transform(body, { type: 'body', metatype: requestClass });
}

async function errorOf(decision: Promise<unknown>): Promise<unknown> {
  return decision.then(
    () => undefined,
    (error: unknown) => error,
  );
}

describe('Deciding on an AI suggestion', () => {
  let suggestions: SingleSuggestionRepository;
  let saveWorkOrder: ReturnType<typeof vi.fn>;
  let publish: ReturnType<typeof vi.fn>;
  let controller: AiSuggestionController;

  /** Every controller works on the same stored suggestion, so two people can decide on it. */
  function controllerFor(userId?: string): AiSuggestionController {
    const service = new AiSuggestionService(
      suggestions,
      stub(), // policyRepo
      stub({ saveWorkOrder }),
      stub(), // noteRepo
      stub({ publish }), // eventBus
      new WorkflowEngine(),
      TenantContext.create({ tenantId: 'tenant-a', userId }),
    );
    return new AiSuggestionController(service);
  }

  beforeEach(() => {
    suggestions = new SingleSuggestionRepository(proposedSuggestion());
    saveWorkOrder = vi.fn(async (workOrder: WorkOrder) => workOrder);
    publish = vi.fn();
    controller = controllerFor('user-1');
  });

  it('#123 TC3 a decision on an outdated version answers 409 VERSION_CONFLICT', async () => {
    await controller.reject(SUGGESTION_ID, { reason: 'Already planned', expectedVersion: 1 });

    const secondUser = controllerFor('user-2');
    const approval = await errorOf(secondUser.approve(SUGGESTION_ID, { expectedVersion: 1 }));
    const rejection = await errorOf(secondUser.reject(SUGGESTION_ID, { reason: 'Not needed', expectedVersion: 1 }));

    for (const error of [approval, rejection]) {
      expect(answerTo(error)).toMatchObject({
        status: 409,
        body: {
          error: { code: 'VERSION_CONFLICT', message: 'AiSuggestion suggestion-1 expected version 1, received 2' },
          intlCode: 'ERROR_VERSION_CONFLICT',
        },
      });
    }
    expect(suggestions.stored).toMatchObject({ status: 'rejected', decidedBy: 'user-1' });
  });

  it('#123 TC3 the second of two simultaneous approvals creates no work order', async () => {
    const decisions = await Promise.allSettled([
      controller.approve(SUGGESTION_ID, { expectedVersion: 1 }),
      controllerFor('user-2').approve(SUGGESTION_ID, { expectedVersion: 1 }),
    ]);

    expect(decisions.map((decision) => decision.status)).toEqual(['fulfilled', 'rejected']);
    expect(saveWorkOrder).toHaveBeenCalledTimes(1);
    expect(saveWorkOrder.mock.calls[0][0].id).toBe(suggestions.stored.workOrderId);
  });

  it('#123 a suggestion can be decided again when its work order could not be saved', async () => {
    saveWorkOrder.mockRejectedValueOnce(new Error('site-1 does not exist'));

    const failed = await errorOf(controller.approve(SUGGESTION_ID, { expectedVersion: 1 }));

    expect(failed).toEqual(new Error('site-1 does not exist'));
    expect(suggestions.stored.status).toBe('proposed');
    await controller.approve(SUGGESTION_ID, { expectedVersion: suggestions.stored.version });
    expect(suggestions.stored.status).toBe('approved');
  });

  it.each([ApproveAiSuggestionRequest, RejectAiSuggestionRequest])(
    '#123 TC3 %o needs the version the user saw',
    async (requestClass) => {
      const failedFields = async (expectedVersion?: number) => {
        const request = plainToInstance(requestClass, { reason: 'Checked', expectedVersion });
        return (await validate(request)).map((error) => error.property);
      };

      expect(await failedFields()).toEqual(['expectedVersion']);
      expect(await failedFields(0)).toEqual(['expectedVersion']);
      expect(await failedFields(1)).toEqual([]);
    },
  );

  describe.each([
    { bodySays: 'another user', body: { decidedBy: 'user-2', reason: 'Checked on site', expectedVersion: 1 } },
    { bodySays: 'nobody', body: { reason: 'Checked on site', expectedVersion: 1 } },
  ])('#274 TC1 a decision names the signed-in user, whatever the body says: $bodySays', ({ body }) => {
    it('an approval', async () => {
      await controller.approve(SUGGESTION_ID, await validated(ApproveAiSuggestionRequest, body));

      expect(suggestions.stored).toMatchObject({ status: 'approved', decidedBy: 'user-1' });
      expect(publish.mock.calls).toEqual([
        [expect.objectContaining({ eventType: 'ai.suggestion.approved', payload: expect.objectContaining({ decidedBy: 'user-1' }) })],
      ]);
    });

    it('a rejection', async () => {
      await controller.reject(SUGGESTION_ID, await validated(RejectAiSuggestionRequest, body));

      expect(suggestions.stored).toMatchObject({ status: 'rejected', decidedBy: 'user-1' });
      expect(publish.mock.calls).toEqual([
        [expect.objectContaining({ eventType: 'ai.suggestion.rejected', payload: expect.objectContaining({ decidedBy: 'user-1' }) })],
      ]);
    });
  });

  it('#274 TC2 a decision without a signed-in user is refused and changes nothing', async () => {
    const before = suggestions.stored;
    const nobody = controllerFor();

    const approval = await errorOf(nobody.approve(SUGGESTION_ID, { expectedVersion: 1 }));
    const rejection = await errorOf(nobody.reject(SUGGESTION_ID, { reason: 'Not needed', expectedVersion: 1 }));

    for (const error of [approval, rejection]) {
      expect(answerTo(error)).toMatchObject({ status: 401, body: { intlCode: 'ERROR_UNAUTHORIZED' } });
    }
    expect(suggestions.stored).toBe(before);
    expect(saveWorkOrder).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
});
