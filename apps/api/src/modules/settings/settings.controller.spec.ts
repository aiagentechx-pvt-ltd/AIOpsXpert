import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { SettingsController } from './settings.controller';

type Handler = (...args: never[]) => unknown;

const routes = SettingsController.prototype;
const POLICY_WRITE_ROUTES: Handler[] = [routes.updatePolicy, routes.savePolicy, routes.resetPolicies];
const API_KEY_ROUTES: Handler[] = [routes.listApiKeys, routes.createApiKey, routes.revokeApiKey];
const OPEN_READ_ROUTES: Handler[] = [routes.getCapabilities, routes.getAllPolicies, routes.getPolicy];

/**
 * Runs the permission guard for one route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: Handler, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], SettingsController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Settings routes', () => {
  it.each(POLICY_WRITE_ROUTES)('#185 TC1 %o needs the settings permission to change policies', (handler) => {
    expect(() => runPermissionGuard(handler, ['work-order:read'])).toThrow(ForbiddenException);
  });

  it.each(API_KEY_ROUTES)('#185 TC2 %o needs the settings permission to manage API keys', (handler) => {
    expect(() => runPermissionGuard(handler, ['work-order:read'])).toThrow(ForbiddenException);
  });

  it.each([...POLICY_WRITE_ROUTES, ...API_KEY_ROUTES])(
    '#185 TC3 %o lets a user with the settings permission through',
    (handler) => {
      expect(runPermissionGuard(handler, ['settings:manage'])).toBe(true);
    },
  );

  it.each(OPEN_READ_ROUTES)('#185 TC4 %o lets a signed-in user with no permissions through', (handler) => {
    expect(runPermissionGuard(handler, [])).toBe(true);
  });
});
