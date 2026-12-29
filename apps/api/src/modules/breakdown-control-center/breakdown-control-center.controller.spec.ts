import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { BreakdownAnalyticsQueryDto } from '@aiopsxpert/api-contracts';
import { TenantContext, ValidationError } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { BreakdownControlCenterController } from './breakdown-control-center.controller';

const routes = BreakdownControlCenterController.prototype;

/** Runs the permission guard for one route, as a user holding the given permissions. */
function runPermissionGuard(handler: (...args: never[]) => unknown, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], BreakdownControlCenterController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

/** Reads query parameters as the API does; the options are those of `main.ts`. */
function readQuery(parameters: Record<string, string>): Promise<BreakdownAnalyticsQueryDto> {
  const pipe = new ValidationPipe({ transform: true, whitelist: true });
  return pipe.transform(parameters, { type: 'query', metatype: BreakdownAnalyticsQueryDto });
}

/** The status and the error the API answers with when a route throws. */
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
  const request = { method: 'GET', url: '/breakdown-control-center/summary' };
  new GlobalExceptionFilter().catch(error, new ExecutionContextHost([request, response]));
  return answer;
}

async function errorOf(work: () => unknown): Promise<unknown> {
  try {
    await work();
  } catch (error) {
    return error;
  }
  throw new Error('Expected the work to fail');
}

describe('Breakdown Control Center routes', () => {
  it('#102 TC1 the control center needs its read permission', async () => {
    for (const handler of [routes.getSummary, routes.getFilterOptions]) {
      const refusal = await errorOf(() => runPermissionGuard(handler, ['work-order:read', 'settings:manage']));

      expect(answerTo(refusal), handler.name).toMatchObject({ status: 403, body: { intlCode: 'ERROR_FORBIDDEN' } });
      expect(runPermissionGuard(handler, ['breakdown-control-center:read']), handler.name).toBe(true);
    }
  });

  it('#102 TC2 a tenantId in the query is dropped', async () => {
    expect(await readQuery({ preset: 'today', tenantId: 'tenant-b' })).not.toHaveProperty('tenantId');
  });

  it('#102 TC4 a bad range is refused with a validation error', async () => {
    const missingDate = await errorOf(() => readQuery({ preset: 'custom', fromDate: '2026-03-01' }));
    const notADate = await errorOf(() => readQuery({ preset: 'custom', fromDate: '2026-02-30', toDate: '2026-03-01' }));
    // What the service throws for a reversed, too long or future range; its own spec covers when.
    const reversed = new ValidationError('fromDate 2026-03-09 is after toDate 2026-03-08');

    const refusals = [
      { error: missingDate, field: 'toDate' },
      { error: notADate, field: 'fromDate' },
      { error: reversed, field: 'fromDate' },
    ];
    for (const { error, field } of refusals) {
      const answer = answerTo(error);
      expect(answer).toMatchObject({ status: 400, body: { intlCode: 'ERROR_VALIDATION' } });
      expect(JSON.stringify(answer.body)).toContain(field);
    }
  });
});
