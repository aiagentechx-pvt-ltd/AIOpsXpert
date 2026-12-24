import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard, TenantGuard } from '../../common/guards/auth.guard';
import { BillingController } from './billing.controller';

type RouteHandler = (...args: never[]) => unknown;

const routes = BillingController.prototype;
const SUBSCRIPTION_WRITE_ROUTES: RouteHandler[] = [routes.createSubscription, routes.cancelSubscription];
const OPEN_READ_ROUTES: RouteHandler[] = [routes.getPlans, routes.getCurrentSubscription, routes.getUsage];

function routeCallFor(handler: RouteHandler, request: { tenantContext?: TenantContext }): ExecutionContextHost {
  return new ExecutionContextHost([request], BillingController, handler);
}

/**
 * Runs the permission guard for one billing route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: RouteHandler, permissions: string[]): boolean {
  const tenantContext = TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions });
  return new PermissionGuard(new Reflector()).canActivate(routeCallFor(handler, { tenantContext }));
}

describe('Billing routes', () => {
  it.each(SUBSCRIPTION_WRITE_ROUTES)('#224 TC1 %o needs the settings permission', (handler) => {
    expect(() => runPermissionGuard(handler, [])).toThrow(ForbiddenException);
    // The other admin-only permission for tenant settings is not enough either.
    expect(() => runPermissionGuard(handler, ['tenant:configure'])).toThrow(ForbiddenException);
  });

  it.each(SUBSCRIPTION_WRITE_ROUTES)('#224 TC2 %o lets a user with the settings permission through', (handler) => {
    expect(runPermissionGuard(handler, ['settings:manage'])).toBe(true);
  });

  it.each(OPEN_READ_ROUTES)('#224 TC3 %o lets a signed-in user with no permissions through', (handler) => {
    expect(runPermissionGuard(handler, [])).toBe(true);
  });

  it('#224 TC4 the payment webhook needs no permission', () => {
    // The payment provider has no signed-in user, so the request carries no tenant context.
    const webhookCall = routeCallFor(routes.handleWebhook, {});

    expect(new TenantGuard(new Reflector()).canActivate(webhookCall)).toBe(true);
    expect(new PermissionGuard(new Reflector()).canActivate(webhookCall)).toBe(true);
  });
});
