import 'reflect-metadata';
import { INestApplication, Inject, MiddlewareConsumer, Module, NestModule, Scope, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory, REQUEST, Reflector } from '@nestjs/core';
import { MarkOnboardingStepRequest, SeedSampleDataRequest } from '@aiopsxpert/api-contracts';
import { TenantContext } from '@aiopsxpert/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionGuard, TenantGuard } from '../../common/guards/auth.guard';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { TransformInterceptor } from '../../interceptors/transform.interceptor';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../../middleware/tenant.middleware';
import { InMemoryOnboardingProgressRepository } from './in-memory-onboarding-progress.test';
import { TenantOnboardingProgressService } from './tenant-onboarding-progress.service';
import { TenantOnboardingService } from './tenant-onboarding.service';
import { TenantSampleDataService } from './tenant-sample-data.service';
import { TenantController } from './tenant.controller';

interface ApiRequest {
  method: string;
  path: string;
  body?: object;
}

const PROGRESS = '/tenants/current/onboarding-progress';
const GET_PROGRESS = { method: 'GET', path: PROGRESS };
const MARK_STEP = { method: 'PATCH', path: `${PROGRESS}/step`, body: { step: 'siteCreated' } };
const SKIP = { method: 'POST', path: `${PROGRESS}/skip` };
const SEED = { method: 'POST', path: '/tenants/current/seed-sample-data', body: { industry: 'PHARMA' } };
const PROGRESS_ROUTES: { route: string; request: ApiRequest }[] = [
  { route: 'GET onboarding-progress', request: GET_PROGRESS },
  { route: 'PATCH onboarding-progress/step', request: MARK_STEP },
  { route: 'POST onboarding-progress/skip', request: SKIP },
];

const progressRepo = new InMemoryOnboardingProgressRepository();
const seedSampleData = vi.fn(async () => ({ siteId: 'site-1' }));

// The test compiler leaves out the types that Nest reads, so they are named here, in the order of the constructor.
[TenantOnboardingService, TenantSampleDataService, TenantOnboardingProgressService, TenantContext].forEach((dependency, index) =>
  Inject(dependency)(TenantController, undefined, index),
);
Reflect.defineMetadata('design:paramtypes', [MarkOnboardingStepRequest], TenantController.prototype, 'markStep');
Reflect.defineMetadata('design:paramtypes', [SeedSampleDataRequest], TenantController.prototype, 'seedSampleData');

@Module({
  controllers: [TenantController],
  providers: [
    { provide: APP_GUARD, useFactory: () => new TenantGuard(new Reflector()) },
    { provide: APP_GUARD, useFactory: () => new PermissionGuard(new Reflector()) },
    // The token of a test request is the signed-in user itself, encoded.
    {
      provide: IAM_TOKEN_VERIFIER,
      useValue: { verify: async (token: string) => JSON.parse(Buffer.from(token, 'base64url').toString()) },
    },
    { provide: TenantContext, scope: Scope.REQUEST, useFactory: (request) => request.tenantContext, inject: [REQUEST] },
    { provide: TenantOnboardingService, useValue: {} },
    { provide: TenantSampleDataService, useValue: { seedSampleData } },
    {
      provide: TenantOnboardingProgressService,
      useFactory: (tenant: TenantContext) => new TenantOnboardingProgressService(tenant, progressRepo),
      inject: [TenantContext],
    },
  ],
})
class TenantApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('{*splat}');
  }
}

describe('Tour progress and sample data routes', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(TenantApiModule, { logger: false });
    // The same as in main.ts.
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    progressRepo.saved.length = 0;
    seedSampleData.mockClear();
  });

  async function send({ method, path, body }: ApiRequest, user: { userId?: string; permissions?: string[] }) {
    const token = Buffer.from(JSON.stringify({ tenantId: 'tenant-a', permissions: [], ...user })).toString('base64url');
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, answer: await response.json() };
  }

  it.each(PROGRESS_ROUTES)('#530 TC1 $route uses the signed-in user', async ({ request }) => {
    // The query and the body name another user, which must not count.
    const path = `${request.path}?userId=user-b`;
    const body = request.method === 'GET' ? undefined : { ...request.body, userId: 'user-b' };

    const { status, answer } = await send({ ...request, path, body }, { userId: 'user-a' });

    expect(status).toBeLessThan(300);
    expect(answer.data.userId).toBe('user-a');
    expect(new Set(progressRepo.saved.map((progress) => progress.userId))).toEqual(new Set(['user-a']));
  });

  it('#530 TC1 a step that one user finishes does not change the progress of another', async () => {
    await send(MARK_STEP, { userId: 'user-a' });

    const { answer: progressOfA } = await send(GET_PROGRESS, { userId: 'user-a' });
    const { answer: progressOfB } = await send(GET_PROGRESS, { userId: 'user-b' });

    expect(progressOfA.data.steps.siteCreated).toBe(true);
    expect(progressOfB.data.steps.siteCreated).toBe(false);
  });

  it.each(PROGRESS_ROUTES)('#530 TC1 $route without a user id in the token answers 401', async ({ request }) => {
    const { status } = await send(request, {});

    expect(status).toBe(401);
    expect(progressRepo.saved).toEqual([]);
  });

  it.each([{ step: 'siteDeleted' }, { step: ['siteCreated'] }, {}])('#530 TC1 the step in %j is refused', async (body) => {
    const { status } = await send({ ...MARK_STEP, body }, { userId: 'user-a' });

    expect(status).toBe(400);
    expect(progressRepo.saved).toEqual([]);
  });

  it('#530 TC2 sample data needs the permission', async () => {
    const refused = await send(SEED, { userId: 'user-a', permissions: ['work-order:read'] });
    expect(refused.status).toBe(403);
    expect(seedSampleData).not.toHaveBeenCalled();

    const accepted = await send(SEED, { userId: 'user-a', permissions: ['settings:manage'] });
    expect(accepted.status).toBe(201);
    expect(seedSampleData).toHaveBeenCalledWith('PHARMA');
  });

  it.each([{ industry: 'HOSPITAL' }, { industry: null }, {}])('#530 TC2 the industry in %j is refused', async (body) => {
    const { status } = await send({ ...SEED, body }, { userId: 'user-a', permissions: ['settings:manage'] });

    expect(status).toBe(400);
    expect(seedSampleData).not.toHaveBeenCalled();
  });
});
