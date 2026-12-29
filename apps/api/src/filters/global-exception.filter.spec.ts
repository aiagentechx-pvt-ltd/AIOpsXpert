import { ArgumentsHost, Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AiCredentialUnreadableError,
  AiRoutingNotConfiguredError,
  ContractCreditStatus,
  InsufficientStockError,
  InvalidStatusError,
  PayoutConflictError,
} from '@aiopsxpert/domain';
import { GlobalExceptionFilter } from './global-exception.filter';

const REQUEST = { method: 'POST', url: '/ai/draft', tenantContext: { tenantId: 'tenant-a', userId: 'user-1' } };

/** What the API answers to a request that ended with this error. */
function answerTo(error: Error): { status: number; body: unknown } {
  const answer = { status: 0, body: undefined as unknown };
  const response = {
    status: (status: number) => {
      answer.status = status;
      return response;
    },
    json: (body: unknown) => {
      answer.body = body;
    },
  };
  const host: ArgumentsHost = new ExecutionContextHost([REQUEST, response]);
  new GlobalExceptionFilter().catch(error, host);
  return answer;
}

describe('GlobalExceptionFilter', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('#422 TC1 the answer says how to set up AI and holds no id', () => {
    expect(answerTo(new AiRoutingNotConfiguredError('tenant-a', 'work_order_draft'))).toEqual({
      status: 422,
      body: {
        success: false,
        data: null,
        error: {
          code: 'AI_ROUTING_NOT_CONFIGURED',
          message: 'AI is not set up for this feature. An admin can choose a provider in Settings, AI.',
          details: undefined,
        },
        intlCode: 'ERROR_AI_ROUTING_NOT_CONFIGURED',
      },
    });
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      expect.objectContaining({ stack: expect.stringContaining('tenant tenant-a feature work_order_draft') }),
    );
  });

  it('#307 TC4 the API answers 422 and says to enter the key again', () => {
    expect(answerTo(new AiCredentialUnreadableError('openai'))).toEqual({
      status: 422,
      body: {
        success: false,
        data: null,
        error: {
          code: 'AI_CREDENTIAL_UNREADABLE',
          message: 'The saved key for openai cannot be read. An admin must enter it again in the AI settings.',
          details: undefined,
        },
        intlCode: 'ERROR_AI_CREDENTIAL_UNREADABLE',
      },
    });
  });

  it('#287 TC7 a payout conflict becomes 409', () => {
    expect(answerTo(new PayoutConflictError('Payout account account-1 still has the open payout payout-1'))).toMatchObject({
      status: 409,
      body: {
        success: false,
        error: { code: 'PAYOUT_CONFLICT', message: 'Payout account account-1 still has the open payout payout-1' },
        intlCode: 'ERROR_PAYOUT_CONFLICT',
      },
    });
  });

  it('#374 TC4 too little stock is answered with 409', () => {
    expect(answerTo(new InsufficientStockError('Widget', 3, 2))).toEqual({
      status: 409,
      body: {
        success: false,
        data: null,
        error: {
          code: 'INSUFFICIENT_STOCK',
          message: 'Insufficient stock for part Widget. Requested: 3, Available: 2',
          details: undefined,
        },
        intlCode: 'ERROR_INSUFFICIENT_STOCK',
      },
    });
  });

  it('#478 TC4 a change that the status does not allow is answered with 400', () => {
    expect(answerTo(new InvalidStatusError('ContractCreditEvent', ContractCreditStatus.Claimed, 'claim'))).toMatchObject({
      status: 400,
      body: { success: false, error: { message: 'Cannot claim ContractCreditEvent in status: claimed' } },
    });
  });
});
