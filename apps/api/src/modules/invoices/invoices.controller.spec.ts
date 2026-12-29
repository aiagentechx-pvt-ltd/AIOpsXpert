import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { TenantContext } from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { InvoiceController } from './invoices.controller';

const DECISION_ROUTES = [
  { route: 'approve', handler: InvoiceController.prototype.approveInvoice },
  { route: 'reject', handler: InvoiceController.prototype.rejectInvoice },
];

/**
 * Runs the permission guard for one route, as a user of the tenant holding the given permissions.
 * Returns true when the guard lets the request through and throws ForbiddenException when it does not.
 */
function runPermissionGuard(handler: (...args: never[]) => unknown, permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: 'tenant-a', userId: 'user-1', permissions }) };
  const routeCall = new ExecutionContextHost([request], InvoiceController, handler);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Invoice decision routes', () => {
  it.each(DECISION_ROUTES)('#285 TC1 a user without invoice:approve gets 403: $route', ({ handler }) => {
    expect(() => runPermissionGuard(handler, ['settings:manage'])).toThrow(ForbiddenException);
  });

  it.each(DECISION_ROUTES)('#285 a user with invoice:approve gets through: $route', ({ handler }) => {
    expect(runPermissionGuard(handler, ['invoice:approve'])).toBe(true);
  });
});
