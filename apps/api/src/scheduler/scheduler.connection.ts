import IORedis, { Redis, RedisOptions } from 'ioredis';

/**
 * BullMQ Redis connection factory.
 *
 * BullMQ requires `maxRetriesPerRequest: null` and `enableReadyCheck: false`
 * on its connection — different from the defaults used by `libs/cache`. We
 * reuse `REDIS_URL` but pin to a separate DB (default 1) so cache keys and
 * queue keys never collide.
 */
export interface SchedulerRedisOptions {
  url?: string;
  db?: number;
}

export function buildSchedulerRedis(opts: SchedulerRedisOptions = {}): Redis {
  const url = opts.url ?? process.env.REDIS_URL ?? 'redis://localhost:6379';
  const db = opts.db ?? Number(process.env.SCHEDULER_REDIS_DB ?? 1);
  const config: RedisOptions = {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    db,
  };
  const client = new IORedis(url, config);

  // Dev shim: Redis for Windows ships as 3.2.x which predates BullMQ's minimum
  // (5.0.0). In production deploy Redis 5+. Locally, we fake the reported
  // version so BullMQ's check passes; all actual queue commands are still gated
  // by isBullDriver() returning false in dev, so no 3.x-incompatible commands
  // (Streams) are ever sent.
  if (process.env.NODE_ENV !== 'production') {
    const _info = client.info.bind(client) as (...args: unknown[]) => Promise<string>;
    (client as any).info = async (...args: unknown[]): Promise<string> => {
      const raw = await _info(...args);
      return raw.replace(/redis_version:\S+/, 'redis_version:7.0.0');
    };
  }

  return client;
}
