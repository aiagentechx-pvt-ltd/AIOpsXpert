import 'reflect-metadata';
import { Controller, INestApplication, MiddlewareConsumer, Module, NestModule, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CacheService, InMemoryCacheBackend } from '@aiopsxpert/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IAM_TOKEN_VERIFIER, TenantMiddleware } from '../../middleware/tenant.middleware';
import { IdempotencyMiddleware } from './idempotency.middleware';

interface Sender {
  tenantId: string;
  /** Left out for a request without a signed-in user. */
  userId?: string;
}

const ANN: Sender = { tenantId: 'tenant-a', userId: 'ann' };
const BOB: Sender = { tenantId: 'tenant-a', userId: 'bob' };

let runsStarted = 0;
let runsFinished = 0;
let runMayFinish = Promise.resolve();

@Controller('orders')
class OrderController {
  @Post()
  async create() {
    runsStarted += 1;
    const run = runsStarted;
    await runMayFinish;
    runsFinished += 1;
    return { run };
  }
}

@Module({
  controllers: [OrderController],
  providers: [
    TenantMiddleware,
    IdempotencyMiddleware,
    // The token of a test request is the sender itself, encoded.
    {
      provide: IAM_TOKEN_VERIFIER,
      useValue: { verify: async (token: string) => JSON.parse(Buffer.from(token, 'base64url').toString()) },
    },
  ],
})
class OrderApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('{*splat}');
    consumer.apply(IdempotencyMiddleware).forRoutes('{*splat}');
  }
}

describe('IdempotencyMiddleware', () => {
  let app: INestApplication;
  let url: string;
  let answersStored: number;

  beforeEach(async () => {
    runsStarted = 0;
    runsFinished = 0;
    runMayFinish = Promise.resolve();
    answersStored = 0;

    const cache = new CacheService(new InMemoryCacheBackend());
    const store = cache.set.bind(cache);
    vi.spyOn(cache, 'set').mockImplementation(async (key, value, ttlSeconds) => {
      await store(key, value, ttlSeconds);
      // The mark of a running request is text; only a finished answer is an object.
      if (typeof value === 'object') answersStored += 1;
    });
    vi.spyOn(CacheService, 'create').mockReturnValue(cache);

    app = await NestFactory.create(OrderApiModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  async function send(sender: Sender, idempotencyKey: string) {
    const token = Buffer.from(JSON.stringify(sender)).toString('base64url');
    const identity: Record<string, string> = sender.userId
      ? { Authorization: `Bearer ${token}` }
      : { 'X-Tenant-Id': sender.tenantId };
    const response = await fetch(`${url}/orders`, {
      method: 'POST',
      headers: { ...identity, 'X-Idempotency-Key': idempotencyKey },
    });
    const body = await response.json();
    // The answer is stored just after it is sent.
    await vi.waitFor(() => expect(answersStored).toBe(runsFinished));
    return { status: response.status, run: body.run, isReplay: response.headers.get('X-Idempotent-Replay') === 'true' };
  }

  it('#227 TC1 the same user gets the stored answer and the work runs once', async () => {
    expect(await send(ANN, 'key-1')).toEqual({ status: 201, run: 1, isReplay: false });
    expect(await send(ANN, 'key-1')).toEqual({ status: 201, run: 1, isReplay: true });
    expect(runsStarted).toBe(1);
  });

  it('#227 TC2 another user of the tenant with the same key gets their own answer', async () => {
    await send(ANN, 'key-1');

    expect(await send(BOB, 'key-1')).toEqual({ status: 201, run: 2, isReplay: false });
  });

  it('#227 TC3 a running request holds back only its own user', async () => {
    let finishRuns = () => {};
    runMayFinish = new Promise((resolve) => {
      finishRuns = resolve;
    });
    const firstOfAnn = send(ANN, 'key-1');
    await vi.waitFor(() => expect(runsStarted).toBe(1));

    const repeatOfAnn = await send(ANN, 'key-1');
    const firstOfBob = send(BOB, 'key-1');
    await vi.waitFor(() => expect(runsStarted).toBe(2));
    finishRuns();

    expect(repeatOfAnn.status).toBe(409);
    expect(await firstOfAnn).toEqual({ status: 201, run: 1, isReplay: false });
    expect(await firstOfBob).toEqual({ status: 201, run: 2, isReplay: false });
  });

  it('#227 TC4 two tenants with the same key do not share an answer', async () => {
    await send(ANN, 'key-1');

    expect(await send({ ...ANN, tenantId: 'tenant-b' }, 'key-1')).toEqual({ status: 201, run: 2, isReplay: false });
  });

  it('#227 TC5 a repeat without a signed-in user is not shared with a signed-in user', async () => {
    const visitor: Sender = { tenantId: ANN.tenantId };

    expect(await send(visitor, 'key-1')).toEqual({ status: 201, run: 1, isReplay: false });
    expect(await send(visitor, 'key-1')).toEqual({ status: 201, run: 1, isReplay: true });
    expect(await send(ANN, 'key-1')).toEqual({ status: 201, run: 2, isReplay: false });

    await send(ANN, 'key-2');
    expect(await send(visitor, 'key-2')).toEqual({ status: 201, run: 4, isReplay: false });
  });

  // Simply joined with the separator, both requests of a pair would give the same text.
  it.each([
    {
      separator: ':',
      first: { sender: { ...ANN, userId: 'a' }, key: 'b:c' },
      second: { sender: { ...ANN, userId: 'a:b' }, key: 'c' },
    },
    {
      separator: '","',
      first: { sender: { ...ANN, userId: 'a' }, key: 'b","c' },
      second: { sender: { ...ANN, userId: 'a","b' }, key: 'c' },
    },
    {
      separator: ': in the tenant',
      first: { sender: { tenantId: 'a', userId: 'b:c' }, key: 'key-1' },
      second: { sender: { tenantId: 'a:b', userId: 'c' }, key: 'key-1' },
    },
  ])('#227 TC6 separators inside a key do not mix up two users: $separator', async ({ first, second }) => {
    await send(first.sender, first.key);

    expect(await send(second.sender, second.key)).toEqual({ status: 201, run: 2, isReplay: false });
  });

  it('#227 TC6 a user named "null" is not taken for a request without a user', async () => {
    await send({ tenantId: ANN.tenantId }, 'key-1');

    expect(await send({ ...ANN, userId: 'null' }, 'key-1')).toEqual({ status: 201, run: 2, isReplay: false });
  });
});
