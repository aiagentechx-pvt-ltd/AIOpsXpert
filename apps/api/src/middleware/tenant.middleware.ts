import { Injectable, NestMiddleware, BadRequestException, UnauthorizedException, Inject } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenantContext } from '@aiopsxpert/domain';
import { IamPrincipal, IamTokenVerifier, IamTokenError } from '@aiopsxpert/auth';
import { v4 as uuidv4 } from 'uuid';

export const IAM_TOKEN_VERIFIER = 'IAM_TOKEN_VERIFIER';

/**
 * Extracts tenant context from the incoming request:
 *   - In production: verifies the JWT signature against the IAM JWKS / public key.
 *   - In development: when no IAM key is configured, falls back to unsigned decode so the
 *     demo-token script keeps working locally. NEVER active when NODE_ENV=production.
 *
 * The legacy X-Tenant-Id header is still accepted as a fallback when no Authorization header
 * is present — used by the public work-request portal and the mobile demo flow. Routes that
 * require a real principal should not accept this header (gated by @Public or RBAC).
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    @Inject(IAM_TOKEN_VERIFIER) private readonly verifier: IamTokenVerifier,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers['authorization'] as string;
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    const correlationId = req.headers['x-correlation-id'] as string;
    const traceId = req.headers['x-trace-id'] as string;

    let principal: Partial<IamPrincipal> = {};

    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        principal = await this.verifier.verify(token);
      } catch (error) {
        if (error instanceof IamTokenError) {
          throw new UnauthorizedException({
            intlCode: error.code === 'EXPIRED' ? 'error.auth.token_expired' : 'error.auth.token_invalid',
            message: error.message,
          });
        }
        throw new UnauthorizedException({
          intlCode: 'error.auth.token_invalid',
          message: 'Invalid authentication token',
        });
      }
    }

    const headerTenantId = req.headers['x-tenant-id'] as string;
    const tenantId = principal.tenantId || headerTenantId;

    if (!tenantId && !isHealthCheck(req.path)) {
      throw new BadRequestException({
        intlCode: 'error.auth.missing_tenant',
        message: 'Missing X-Tenant-Id header or valid Authorization token',
      });
    }

    (req as any).tenantContext = TenantContext.create({
      tenantId,
      userId: principal.userId,
      roleTypes: principal.roleTypes,
      permissions: principal.permissions,
      menuPermissions: principal.menuPermissions,
      designationId: principal.designationId,
      assetCategoryIds: principal.assetCategoryIds,
      siteIds: principal.siteIds,
      requestId,
      correlationId,
      traceId,
      locale: principal.locale,
      timezone: principal.timezone,
    });

    res.setHeader('x-request-id', requestId);
    if (correlationId) res.setHeader('x-correlation-id', correlationId);

    next();
  }
}

function isHealthCheck(path: string): boolean {
  return path === '/health' || path === '/readiness' || path === '/health/ready';
}
