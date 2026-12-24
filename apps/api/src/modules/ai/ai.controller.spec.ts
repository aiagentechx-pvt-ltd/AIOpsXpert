import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { AiController } from './ai.controller';

type Handler = (...args: never[]) => unknown;

const routes = AiController.prototype;
const PROVIDER_KEY_ROUTES: Handler[] = [
  routes.listCredentials,
  routes.createCredential,
  routes.rotateCredential,
  routes.deleteCredential,
  routes.testCredential,
];
const ROUTING_ROUTES: Handler[] = [routes.listRouting, routes.replaceRouting];
const OPEN_READ_ROUTES: Handler[] = [
  routes.listProviders,
  routes.listModelsForProvider,
  routes.listAllModels,
  routes.recommendedForFeature,
  routes.usage,
];

/**
 * Runs the permission guard for one route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: Handler, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], AiController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('AI settings routes', () => {
  it.each(PROVIDER_KEY_ROUTES)('#225 TC1 %o needs the settings permission to manage provider keys', (handler) => {
    expect(() => runPermissionGuard(handler, ['work-order:read'])).toThrow(ForbiddenException);
  });

  it.each(ROUTING_ROUTES)('#225 TC2 %o needs the settings permission to see or change the routing', (handler) => {
    expect(() => runPermissionGuard(handler, ['work-order:read'])).toThrow(ForbiddenException);
  });

  it.each([...PROVIDER_KEY_ROUTES, ...ROUTING_ROUTES])(
    '#225 TC3 %o lets a user with the settings permission through',
    (handler) => {
      expect(runPermissionGuard(handler, ['settings:manage'])).toBe(true);
    },
  );

  it.each(OPEN_READ_ROUTES)('#225 TC4 %o lets a signed-in user with no permissions through', (handler) => {
    expect(runPermissionGuard(handler, [])).toBe(true);
  });
});
