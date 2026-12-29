/**
 * Idempotency middleware — server-side dedup of write requests carrying
 * `X-Idempotency-Key`.
 *
 * Why this exists: mobile / integration clients retry mutations after flaky
 * network. Without server-side dedup, a duplicate retry creates a duplicate WO,
 * a duplicate calibration record, a duplicate inventory usage. With dedup, the
 * second request returns the cached response from the first — same body, same
 * status code — and no second write happens.
 *
 * Algorithm:
 *
 *   1. Apply only to non-idempotent HTTP methods (POST/PATCH/PUT/DELETE).
 *   2. Compute the cache key from the tenant, the user and the idempotency key, so a
 *      stored answer goes back only to the user who sent the request. Requests without
 *      a signed-in user have `null` as the user, which no user id can be.
 *   3. Check the cache:
 *        - HIT  → respond immediately with the cached body + status.
 *        - MISS → mark the key as "in-flight" with a short TTL (10 s) to lock
 *                 concurrent retries; let the request proceed.
 *   4. After the request completes successfully (2xx or 4xx that's deterministic):
 *        - cache the response body + status with a 24 h TTL.
 *      5xx and network errors are NOT cached — the client should retry.
 *      Nor is an answer with `Cache-Control: no-store`: it holds a secret that is shown once.
 *
 * Scope: idempotency-key is OPTIONAL. Endpoints that don't receive the header
 * pass through unchanged. This keeps backwards compatibility with web requests
 * that don't yet send the header. The Razorpay webhooks always pass through.
 *
 * Required for SOC 2 CC8.1 (change control via idempotent writes) and is the
 * server side of [[feedback-offline-sync-hardening]].
 */

import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { CacheService } from '@aiopsxpert/cache';
import { TenantContext } from '@aiopsxpert/domain';
import { isRazorpayWebhook } from '../../middleware/tenant.middleware';

const IDEMPOTENCY_HEADER = 'x-idempotency-key';
const IN_FLIGHT_TTL_SECONDS = 10;
const COMPLETED_TTL_SECONDS = 24 * 60 * 60; // 24 h
const APPLICABLE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const IN_FLIGHT_MARKER = '__IN_FLIGHT__';

interface CachedResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

@Injectable()
export class IdempotencyMiddleware implements NestMiddleware {
  private readonly logger = new Logger(IdempotencyMiddleware.name);
  private readonly cache: CacheService;

  constructor() {
    this.cache = CacheService.create();
  }

  async use(req: Request & { tenantContext?: TenantContext }, res: Response, next: NextFunction): Promise<void> {
    if (!APPLICABLE_METHODS.has(req.method)) return next();
    // A stored answer would be sent before the handler checks the signature.
    if (isRazorpayWebhook(req.method, req.originalUrl)) return next();

    const idempotencyKey = req.header(IDEMPOTENCY_HEADER);
    if (!idempotencyKey) return next(); // optional header

    const tenantId = req.tenantContext?.tenantId ?? req.header('x-tenant-id') ?? null;
    const userId = req.tenantContext?.userId ?? null;
    // JSON quotes and escapes each part, so two different combinations never give the same key.
    const cacheKey = `idem:${JSON.stringify([tenantId, userId, idempotencyKey])}`;

    // ── Replay path ─────────────────────────────────────────────────────────
    const existing = await this.cache.get<CachedResponse | string>(cacheKey);
    if (existing && typeof existing === 'object') {
      // Cache hit — replay the original response.
      res.setHeader('X-Idempotent-Replay', 'true');
      if (existing.headers) {
        for (const [k, v] of Object.entries(existing.headers)) res.setHeader(k, v);
      }
      res.status(existing.status).json(existing.body);
      return;
    }
    if (existing === IN_FLIGHT_MARKER) {
      // Another request with the same key is currently being processed.
      // Returning 409 here lets the client back off + retry; preferable to
      // racing two writes that both incur side effects.
      res.status(409).json({
        message: 'A request with this idempotency key is in flight. Retry shortly.',
        intlCode: 'error.idempotency.in_flight',
      });
      return;
    }

    // ── First-time path ────────────────────────────────────────────────────
    // Mark in-flight so concurrent retries get the 409 above instead of double-writing.
    await this.cache.set(cacheKey, IN_FLIGHT_MARKER, IN_FLIGHT_TTL_SECONDS);

    // Wrap res.json to capture the final body so we can cache it for replays.
    const originalJson = res.json.bind(res);
    let capturedBody: unknown;
    (res as any).json = (body: unknown) => {
      capturedBody = body;
      return originalJson(body);
    };

    res.on('finish', async () => {
      const status = res.statusCode;
      // Cache successful responses (2xx) and deterministic client errors (4xx
      // except 408/429 which are transient). 5xx and 408/429 are NOT cached so
      // the client's retry can hit a fresh path.
      const isFinalStatus =
        (status >= 200 && status < 300) || (status >= 400 && status < 500 && status !== 408 && status !== 429);
      const cacheable = isFinalStatus && res.getHeader('Cache-Control') !== 'no-store';
      if (!cacheable) {
        // Drop the in-flight marker so the client can retry without waiting for TTL
        await this.cache.del(cacheKey).catch(() => undefined);
        return;
      }
      const payload: CachedResponse = {
        status,
        body: capturedBody,
      };
      await this.cache.set(cacheKey, payload, COMPLETED_TTL_SECONDS).catch((err) => {
        this.logger.warn(`Failed to cache idempotency response for ${cacheKey}: ${err}`);
      });
    });

    next();
  }
}
