import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { LineClearanceController } from './line-clearance.controller';

type Handler = (...args: never[]) => unknown;

const routes = LineClearanceController.prototype;
const SIGNING_ROUTES: Handler[] = [routes.signGate, routes.rejectGate];
const OTHER_ROUTES: Handler[] = [
  routes.startLineClearance,
  routes.listLineClearances,
  routes.getLineClearance,
  routes.respondChecklist,
  routes.recordEvidence,
];

/**
 * Runs the permission guard for one route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: Handler, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], LineClearanceController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Line clearance routes', () => {
  it.each(SIGNING_ROUTES)('#214 TC1 %o needs the signing permission', (handler) => {
    expect(() => runPermissionGuard(handler, ['task:execute'])).toThrow(ForbiddenException);
  });

  it.each(SIGNING_ROUTES)('#214 TC2 %o lets a user with the signing permission through', (handler) => {
    expect(runPermissionGuard(handler, ['line-clearance:sign'])).toBe(true);
  });

  it.each(OTHER_ROUTES)('#214 TC3 %o lets a signed-in user with no permissions through', (handler) => {
    expect(runPermissionGuard(handler, [])).toBe(true);
  });
});
