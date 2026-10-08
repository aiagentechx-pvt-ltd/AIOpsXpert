// OTel must be bootstrapped before any other module so its patches apply.
import { setupTracing } from './common/tracing/tracing';
setupTracing();

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AppDataSource } from '@aiopsxpert/database';
import { TransformInterceptor } from './interceptors/transform.interceptor';
import { GlobalExceptionFilter } from './filters/global-exception.filter';
import { baseLogger } from './common/logger/structured-logger.service';
import pinoHttp from 'pino-http';
import { randomUUID } from 'crypto';

function assertProductionEnv(): void {
  if (process.env.NODE_ENV !== 'production') return;

  const required: Record<string, string> = {
    DATABASE_URL: 'PostgreSQL connection string',
    REDIS_URL: 'Redis connection string',
    IAM_JWKS_URL: 'IAM JWKS endpoint (e.g. https://iam.yourdomain.com/.well-known/jwks.json) — or set IAM_PUBLIC_KEY',
    ALLOWED_ORIGINS: 'Comma-separated list of allowed CORS origins',
    // Checked HERE even though libs/ai/src/encryption.ts already throws for it.
    // That throw happens during Nest DI, one module at a time, so a missing
    // value surfaced only after the database had connected and migrations had
    // run — and it surfaced ALONE, hiding anything else still unset. Listing it
    // means every missing variable is reported together, before any I/O.
    // Must decode to exactly 32 bytes; generate with `openssl rand -base64 32`.
    AI_KMS_KEK_BASE64: 'Base64 AES-256 key wrapping per-tenant AI credential DEKs',
  };

  // Payments are OPTIONAL. Razorpay used to be unconditionally required here,
  // which meant the whole API — assets, work orders, everything — refused to
  // boot on a deployment that simply does not take payments yet. That is what
  // kept aiopsxpert-api in a restart loop in production.
  //
  // Enablement is DERIVED from RAZORPAY_KEY_ID rather than a separate flag, so
  // there is no way to end up half-configured: either no Razorpay variables are
  // set and the billing/payments routes are inert, or a key id is present and
  // the other two become mandatory. A key id with no secret is the dangerous
  // middle state, and it is exactly what this rejects.
  //
  // Nothing else needs guarding at boot: RazorpayConnector's constructor only
  // stores its arguments, so an unconfigured one is inert until called.
  if (process.env.RAZORPAY_KEY_ID) {
    required.RAZORPAY_KEY_SECRET = 'Razorpay key secret (required because RAZORPAY_KEY_ID is set)';
    required.RAZORPAY_WEBHOOK_SECRET =
      'Razorpay webhook HMAC secret (required because RAZORPAY_KEY_ID is set)';
  }

  // At least one of JWKS URL or static public key must be present
  const hasIamKey = process.env.IAM_JWKS_URL || process.env.IAM_PUBLIC_KEY;
  if (!hasIamKey) {
    throw new Error(
      '[Boot] Missing IAM verification key. Set IAM_JWKS_URL (preferred) or IAM_PUBLIC_KEY before starting in production.',
    );
  }

  const missing = Object.entries(required)
    .filter(([key]) => key !== 'IAM_JWKS_URL' && !process.env[key])
    .map(([key, desc]) => `  ${key} — ${desc}`);

  if (missing.length > 0) {
    throw new Error(`[Boot] Missing required environment variables:\n${missing.join('\n')}`);
  }
}

async function bootstrap() {
  assertProductionEnv();

  if (process.env.DATABASE_URL) {
    await AppDataSource.initialize();
    baseLogger.info('Database connection initialised');
  } else {
    baseLogger.warn('DATABASE_URL not set — running without DB-backed persistence');
  }

  const app = await NestFactory.create(AppModule, {
    // Silence NestJS built-in logger; structured logging handled by pino-http + StructuredLogger
    bufferLogs: true,
    logger: ['error', 'warn'],
  });

  // ─── Pino HTTP request logging ─────────────────────────────────────────────
  // Attaches a child pino logger to every request with requestId + tenantId.
  // The `req.log` instance is picked up by downstream services via TenantContext.
  app.use(
    pinoHttp({
      logger: baseLogger,
      genReqId: (req) => {
        const existing = req.headers['x-request-id'];
        return (Array.isArray(existing) ? existing[0] : existing) ?? randomUUID();
      },
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
            url: req.url,
            tenantId: req.headers['x-tenant-id'],
          };
        },
        res(res) {
          return { statusCode: res.statusCode };
        },
      },
      // Skip health/readiness probe noise in production
      autoLogging: {
        ignore: (req) => req.url === '/health' || req.url === '/readiness',
      },
      customLogLevel: (_req, res, err) => {
        if (err || (res.statusCode && res.statusCode >= 500)) return 'error';
        if (res.statusCode && res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );

  // Restrict CORS to the explicit allowlist from ALLOWED_ORIGINS.
  // In development (ALLOWED_ORIGINS unset) we allow localhost ports used by the
  // web and mobile dev servers.  In production ALLOWED_ORIGINS is required and
  // enforced by assertProductionEnv() above.
  const rawOrigins = process.env.ALLOWED_ORIGINS;
  const allowedOrigins = rawOrigins
    ? rawOrigins.split(',').map(o => o.trim()).filter(Boolean)
    : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:4000'];

  app.enableCors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (no Origin header) and preflight
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin '${origin}' not in allowlist`));
      }
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id', 'x-api-key', 'x-request-id'],
  });
  // Required for OnApplicationShutdown hooks (EventBusModule drains Kafka
  // producer + consumer; SchedulerBootstrap closes QueueEvents).
  app.enableShutdownHooks();
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  // Enable raw body so the Razorpay webhook handler can verify the HMAC
  // (NestJS rawBody requires the option at creation time, so we handle it
  // via the middleware approach — pino-http parses body only after it's read).
  (app as any).useBodyParser?.('json', { verify: (req: any, _res: any, buf: Buffer) => { req.rawBody = buf; } });

  // ─── OpenAPI / Swagger ─────────────────────────────────────────────────────
  const config = new DocumentBuilder()
    .setTitle('AIOpsXpert API')
    .setDescription(
      'Intelligent Infrastructure Maintenance & Workforce Orchestration — ' +
      'India-first CMMS with Calibration, IoT, WhatsApp, and GST compliance.',
    )
    .setVersion('1.0')
    .setContact('AIAgentechX Support', 'https://aiagentechx.com', 'support@aiagentechx.com')
    .addTag('Assets', 'Asset lifecycle management')
    .addTag('Work Orders', 'Work order creation, assignment, and closure')
    .addTag('Calibration', 'ISO 17025-compliant calibration schedules and certificates')
    .addTag('IoT', 'Sensor data ingestion and threshold-based automation')
    .addTag('Field Service', 'GPS-validated dispatch and travel tracking')
    .addTag('Preventive Maintenance', 'PM schedules and automatic WO generation')
    .addTag('OEE', 'Overall Equipment Effectiveness and production KPIs')
    .addTag('Billing', 'Subscriptions, plans, and Razorpay/UPI Autopay')
    .addTag('Reporting', 'GST summaries, energy KPIs, and custom reports')
    .addTag('Public', 'Public work-request portal and webhook endpoints')
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'ApiKey')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT')
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey, methodKey) => `${controllerKey}_${methodKey}`,
    deepScanRoutes: true,
  });
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      displayRequestDuration: true,
    },
    customSiteTitle: 'AIOpsXpert — API Reference',
  });

  await mountBullBoard(app);

  const port = Number(process.env.PORT ?? 3333);
  await app.listen(port);
  baseLogger.info({ port, docs: `http://localhost:${port}/docs` }, 'AIOpsXpert API listening');
}

/**
 * Mount Bull Board under /admin/queues. Behind the normal auth chain — same
 * guard set as everything else; tenant admin permission required.
 *
 * Dynamic-imported because the package may be absent in extreme stripped
 * builds; failing soft here lets the API boot even if Bull Board isn't
 * installed.
 */
async function mountBullBoard(app: import('@nestjs/common').INestApplication): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { createBullBoard } = require('@bull-board/api');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { BullMQAdapter } = require('@bull-board/api/bullMQAdapter');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ExpressAdapter } = require('@bull-board/express');
    const { getQueueToken } = await import('@nestjs/bullmq');
    const { QUEUE_MAINTENANCE, QUEUE_SYSTEM } = await import('./scheduler/scheduler.constants');

    const maintenanceQueue = app.get(getQueueToken(QUEUE_MAINTENANCE));
    const systemQueue = app.get(getQueueToken(QUEUE_SYSTEM));

    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath('/admin/queues');
    createBullBoard({
      queues: [new BullMQAdapter(maintenanceQueue), new BullMQAdapter(systemQueue)],
      serverAdapter,
    });
    app.getHttpAdapter().getInstance().use('/admin/queues', serverAdapter.getRouter());
  } catch (err) {
    // Bull Board is non-critical; log and continue.
    // eslint-disable-next-line no-console
    console.warn('Bull Board not mounted:', (err as Error).message);
  }
}

void bootstrap();
