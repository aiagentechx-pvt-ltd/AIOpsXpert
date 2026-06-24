import { Injectable, LoggerService, Scope, Inject, Optional } from '@nestjs/common';
import pino from 'pino';
import { TenantContext } from '@aiopsxpert/domain';

// Module-level singleton logger so Pino's transport is only created once.
const baseLogger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  base: { service: 'mms-api', version: process.env.npm_package_version ?? '0.0.0' },
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(process.env.NODE_ENV !== 'production' && {
    transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } },
  }),
});

@Injectable({ scope: Scope.TRANSIENT })
export class StructuredLogger implements LoggerService {
  private contextName = 'App';
  private child: pino.Logger;

  constructor(
    @Optional() @Inject(TenantContext)
    private readonly tenantContext?: TenantContext,
  ) {
    this.child = baseLogger.child({ context: this.contextName });
  }

  setContext(context: string) {
    this.contextName = context;
    this.child = baseLogger.child({ context });
  }

  private meta() {
    if (!this.tenantContext) return {};
    return {
      tenantId: this.tenantContext.tenantId,
      userId: this.tenantContext.userId,
      requestId: this.tenantContext.requestId,
      traceId: this.tenantContext.traceId,
      correlationId: this.tenantContext.correlationId,
    };
  }

  log(message: any, context?: string) {
    const logger = context ? this.child.child({ context }) : this.child;
    const msg = typeof message === 'string' ? message : JSON.stringify(message);
    logger.info(this.meta(), msg);
  }

  error(message: any, trace?: string, context?: string) {
    const logger = context ? this.child.child({ context }) : this.child;
    const msg = typeof message === 'string' ? message : JSON.stringify(message);
    logger.error({ ...this.meta(), stack: trace }, msg);
  }

  warn(message: any, context?: string) {
    const logger = context ? this.child.child({ context }) : this.child;
    const msg = typeof message === 'string' ? message : JSON.stringify(message);
    logger.warn(this.meta(), msg);
  }

  debug(message: any, context?: string) {
    const logger = context ? this.child.child({ context }) : this.child;
    const msg = typeof message === 'string' ? message : JSON.stringify(message);
    logger.debug(this.meta(), msg);
  }

  verbose(message: any, context?: string) {
    const logger = context ? this.child.child({ context }) : this.child;
    const msg = typeof message === 'string' ? message : JSON.stringify(message);
    logger.trace(this.meta(), msg);
  }
}

/** Exported so main.ts can create the pino-http middleware. */
export { baseLogger };
