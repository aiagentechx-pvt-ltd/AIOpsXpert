import { Injectable, CanActivate, ExecutionContext, ForbiddenException, UnauthorizedException, SetMetadata, mixin, Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantContext } from '@aiopsxpert/domain';

/**
 * Metadata key for public routes.
 */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Decorator to mark a route as public (bypasses TenantGuard and PermissionGuard).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Guard that lets only a signed-in user of a tenant reach a route, unless the route is `@Public()`.
 * TenantMiddleware puts the tenant and the user on the request.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenantContext = request.tenantContext as TenantContext;

    if (!tenantContext || !tenantContext.tenantId) {
      throw new UnauthorizedException('Tenant context missing or invalid');
    }

    if (!tenantContext.userId) {
      throw new UnauthorizedException('This route requires a signed-in user');
    }

    return true;
  }
}

/**
 * Metadata key for permissions.
 */
export const PERMISSIONS_KEY = 'permissions';

/**
 * Decorator to require specific permissions.
 */
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

/**
 * Guard that checks if the current user has the required permissions from IAM.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenantContext = request.tenantContext as TenantContext;

    if (!tenantContext) {
      throw new UnauthorizedException();
    }

    // Check if user has ALL required permissions
    const hasAllPermissions = requiredPermissions.every((permission) =>
      tenantContext.permissions.includes(permission)
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
