import 'reflect-metadata';
import { Controller, INestApplication, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getQueueToken } from '@nestjs/bullmq';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../middleware/tenant.middleware';
import { mountQueueAdminPage } from './queue-admin-page';
import { QUEUE_MAINTENANCE, QUEUE_SYSTEM } from './scheduler.constants';

const PAGE = '/admin/queues';
const PAGE_API = '/admin/queues/api/queues';
const WITH_TENANT = { 'X-Tenant-Id': 'tenant-1' };

@Controller('other')
class OtherController {}

@Module({
  controllers: [OtherController],
  providers: [
    { provide: IAM_TOKEN_VERIFIER, useValue: { verify: vi.fn() } },
    {
      provide: TenantMiddleware,
      useFactory: (verifier: ConstructorParameters<typeof TenantMiddleware>[0]) => new TenantMiddleware(verifier),
      inject: [IAM_TOKEN_VERIFIER],
    },
    { provide: getQueueToken(QUEUE_MAINTENANCE), useValue: fakeQueue(QUEUE_MAINTENANCE) },
    { provide: getQueueToken(QUEUE_SYSTEM), useValue: fakeQueue(QUEUE_SYSTEM) },
  ],
})
class ApiWithQueuesModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}

/** The page accepts a queue by its version mark, so no Redis is needed here. */
function fakeQueue(name: string) {
  return { name, metaValues: { version: 'bullmq:test' } };
}

describe('mountQueueAdminPage', () => {
  let app: INestApplication | undefined;

  async function startApi(): Promise<string> {
    app = await NestFactory.create(ApiWithQueuesModule, { logger: false });
    await mountQueueAdminPage(app);
    await app.listen(0, '127.0.0.1');
    return app.getUrl();
  }

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app?.close();
    app = undefined;
  });

  it.each([undefined, '', 'false', '1', 'TRUE'])(
    '#197 TC1 the queue admin page answers 404 when the switch is %j',
    async (value) => {
      vi.stubEnv('QUEUE_ADMIN_ENABLED', value);
      const url = await startApi();

      for (const path of [PAGE, PAGE_API]) {
        expect((await fetch(url + path)).status).toBe(404);
        expect((await fetch(url + path, { headers: WITH_TENANT })).status).toBe(404);
      }
    },
  );

  it('#197 TC2 the queue admin page is mounted when it is switched on', async () => {
    vi.stubEnv('QUEUE_ADMIN_ENABLED', 'true');
    const url = await startApi();

    const response = await fetch(url + PAGE);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
  });
});
