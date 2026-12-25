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
 *
 * Health checks and Razorpay webhooks pass through without a tenant context.
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    @Inject(IAM_TOKEN_VERIFIER) private readonly verifier: IamTokenVerifier,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // Probes carry no tenant, and TenantContext.create() throws without one, so
    // they must bypass tenant resolution entirely — merely skipping the 400
    // below just turns it into a 500. Every global guard already lets them
    // through (@Public, no capability requirement).
    if (isHealthCheck(req.originalUrl)) {
      return next();
    }

    // The signature proves the sender, and the signed event names the tenant or the payment. A tenant
    // or a token that the caller sends with it must not count, so no header is read.
    if (isRazorpayWebhook(req.method, req.originalUrl)) {
      return next();
    }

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
          throw toUnauthorized(error);
        }
        throw new UnauthorizedException({
          intlCode: 'error.auth.token_invalid',
          message: 'Invalid authentication token',
        });
      }
    }

    const headerTenantId = req.headers['x-tenant-id'] as string;
    const tenantId = principal.tenantId || headerTenantId;

    if (!tenantId) {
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
      displayName: principal.displayName,
    });

    res.setHeader('x-request-id', requestId);
    if (correlationId) res.setHeader('x-correlation-id', correlationId);

    next();
  }
}

/**
 * Screens show this message to the user as it is, so an expired sign-in says what to do.
 * The caller gets only the message: GlobalExceptionFilter sets `intlCode` to ERROR_UNAUTHORIZED.
 */
function toUnauthorized(error: IamTokenError): UnauthorizedException {
  if (error.code === 'EXPIRED') {
    return new UnauthorizedException({
      intlCode: 'error.auth.token_expired',
      message: 'Your sign-in has expired. Please sign in again.',
    });
  }
  return new UnauthorizedException({ intlCode: 'error.auth.token_invalid', message: error.message });
}

/**
 * Takes `req.originalUrl`, NOT `req.path`. The middleware is mounted with
 * `forRoutes('{*splat}')`, and Express strips the matched mount path, so inside it
 * `req.path` is always `/` — the exemption never matched, every probe got a 400,
 * and Docker marked the container unhealthy while it was serving fine.
 */
export function isHealthCheck(originalUrl: string): boolean {
  const path = originalUrl.split('?')[0];
  return path === '/health' || path === '/readiness' || path === '/health/ready';
}

const RAZORPAY_WEBHOOK_PATHS = ['/billing/webhook/razorpay', '/payments/webhook/razorpay'];

/**
 * True for the requests that Razorpay sends to the API. Takes `req.originalUrl` for the same reason as `isHealthCheck`.
 * A route on this list has no tenant and no signed-in user, so its handler must check the signature first.
 */
export function isRazorpayWebhook(method: string, originalUrl: string): boolean {
  return method === 'POST' && RAZORPAY_WEBHOOK_PATHS.includes(originalUrl.split('?')[0]);
}
