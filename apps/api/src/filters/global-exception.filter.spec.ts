import { ArgumentsHost, Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InsufficientStockError } from '@aiopsxpert/domain';
import { GlobalExceptionFilter } from './global-exception.filter';

const REQUEST = { method: 'POST', url: '/tasks/task-1/complete', tenantContext: { tenantId: 'tenant-a', userId: 'user-1' } };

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
});
