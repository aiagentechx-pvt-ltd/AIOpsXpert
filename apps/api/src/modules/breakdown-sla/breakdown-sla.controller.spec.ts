import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { BreakdownSlaController } from './breakdown-sla.controller';

const routes = BreakdownSlaController.prototype;

/**
 * Runs the permission guard for one route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: (...args: never[]) => unknown, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], BreakdownSlaController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Breakdown SLA target routes', () => {
  it('#91 TC1 only administrators can change SLA targets', () => {
    for (const handler of [routes.list, routes.saveAll]) {
      expect(() => runPermissionGuard(handler, ['work-order:read']), handler.name).toThrow(ForbiddenException);
      expect(runPermissionGuard(handler, ['settings:manage']), handler.name).toBe(true);
    }
  });
});
