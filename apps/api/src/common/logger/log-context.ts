/**
 * AsyncLocalStorage-based log context for background work (BullMQ processors,
 * Kafka consumers, audit mirror, etc.) — anything that runs OUTSIDE an HTTP
 * request and therefore doesn't have a request-scoped `TenantContext`.
 *
 * Why ALS, not request-scope DI: NestJS `@Injectable({ scope: Scope.REQUEST })`
 * only fires on the HTTP request pipeline. BullMQ workers are invoked by the
 * BullMQ poll loop, not by NestJS controllers, so the request scope is empty.
 * `AsyncLocalStorage` propagates a context through Promise chains regardless
 * of who started the chain — exactly what background jobs need.
 *
 * AGENTS.md §Observability Contract: all logs must include `requestId`,
 * `correlationId`, `traceId`, `tenantId`, `userId`. This module provides the
 * mechanism for background services to honor that contract.
 */

import { AsyncLocalStorage } from 'async_hooks';
import pino from 'pino';
import { baseLogger } from './structured-logger.service';

export interface LogContext {
  tenantId?: string;
  userId?: string;
  requestId?: string;
  traceId?: string;
  correlationId?: string;
  /** Set when running inside a BullMQ job — distinguishes job logs from HTTP logs. */
  jobId?: string;
  jobName?: string;
  queue?: string;
  /** Free-form attributes — additional structured fields the caller wants on every log inside this scope. */
  extra?: Record<string, unknown>;
}

const storage = new AsyncLocalStorage<LogContext>();

/**
 * Run `fn` with `ctx` bound to the current async-context. Every
 * `getJobLogger(...)` call inside `fn` (and its async descendants) will
 * automatically merge `ctx` into the log line.
 */
export function runWithLogContext<T>(ctx: LogContext, fn: () => Promise<T>): Promise<T> {
  return storage.run(ctx, fn);
}

/** Returns the current log context, or `null` outside a runWithLogContext scope. */
export function currentLogContext(): LogContext | null {
  return storage.getStore() ?? null;
}

/**
 * Returns a pino child logger tagged with whatever ALS context is currently
 * active. Use this in background services (processors, audit-mirror, kafka
 * bridge) so logs honor AGENTS.md's "every log must include requestId /
 * correlationId / traceId / tenantId / userId" contract without manually
 * threading those fields through every function signature.
 *
 * Outside a runWithLogContext scope, returns a plain pino child with just the
 * given `component` tag — the existing pino-http middleware tags HTTP-path
 * logs separately, so this is only meaningful for background work.
 */
export function getJobLogger(component: string): pino.Logger {
  const ctx = currentLogContext();
  const fields: Record<string, unknown> = { component };
  if (ctx) {
    if (ctx.tenantId) fields.tenantId = ctx.tenantId;
    if (ctx.userId) fields.userId = ctx.userId;
    if (ctx.requestId) fields.requestId = ctx.requestId;
    if (ctx.traceId) fields.traceId = ctx.traceId;
    if (ctx.correlationId) fields.correlationId = ctx.correlationId;
    if (ctx.jobId) fields.jobId = ctx.jobId;
    if (ctx.jobName) fields.jobName = ctx.jobName;
    if (ctx.queue) fields.queue = ctx.queue;
    if (ctx.extra) Object.assign(fields, ctx.extra);
  }
  return baseLogger.child(fields);
}
