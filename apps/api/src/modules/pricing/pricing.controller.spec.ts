import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { PricingController } from './pricing.controller';

type RouteHandler = (...args: never[]) => unknown;

const { subscribe, getPlans, getCurrentSubscription } = PricingController.prototype;

/**
 * Runs the permission guard for one pricing route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: RouteHandler, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], PricingController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Pricing routes', () => {
  it('#177 TC1 a user without the settings permission cannot subscribe the tenant to a plan', () => {
    expect(() => runPermissionGuard(subscribe, ['work-order:read'])).toThrow(ForbiddenException);
  });

  it('#177 TC2 the permission guard lets a user with the settings permission subscribe', () => {
    expect(runPermissionGuard(subscribe, ['settings:manage'])).toBe(true);
  });

  it('#177 TC4 any signed-in user can read the plans and the current subscription', () => {
    expect(runPermissionGuard(getPlans, [])).toBe(true);
    expect(runPermissionGuard(getCurrentSubscription, [])).toBe(true);
  });
});
