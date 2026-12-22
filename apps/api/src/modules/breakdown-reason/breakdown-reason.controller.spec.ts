import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException, Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { BreakdownReasonPickerController, BreakdownReasonSettingsController } from './breakdown-reason.controller';

interface Route {
  controller: Type<unknown>;
  handler: (...args: never[]) => unknown;
}

const settingsRoutes = BreakdownReasonSettingsController.prototype;
const MANAGING_ROUTES: Route[] = [settingsRoutes.listAll, settingsRoutes.create, settingsRoutes.update].map(
  (handler) => ({ controller: BreakdownReasonSettingsController, handler })
);
const PICKER_ROUTE: Route = {
  controller: BreakdownReasonPickerController,
  handler: BreakdownReasonPickerController.prototype.listActive
};

/**
 * Runs the permission guard for one route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(route: Route, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], route.controller, route.handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Breakdown reason routes', () => {
  it('#82 TC1 managing reasons needs the settings permission', () => {
    for (const route of MANAGING_ROUTES) {
      expect(() => runPermissionGuard(route, ['work-order:read']), route.handler.name).toThrow(ForbiddenException);
      expect(runPermissionGuard(route, ['settings:manage']), route.handler.name).toBe(true);
    }
  });

  it('any signed-in user of the tenant can read the active reasons for a picker', () => {
    expect(runPermissionGuard(PICKER_ROUTE, [])).toBe(true);
  });
});
