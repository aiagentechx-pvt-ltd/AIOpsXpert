import { Module } from '@nestjs/common';
import { HealthController, ReadinessController, DATA_SOURCE, REDIS_CLIENT } from './health.controller';
import { AppDataSource } from '@aiopsxpert/database';
import Redis from 'ioredis';

let redisClient: Redis | null = null;
function getRedisClient(): Redis | null {
  if (redisClient !== null) return redisClient;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  redisClient = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  redisClient.connect().catch(() => {
    // Connection failure is surfaced by the readiness check itself.
  });
  return redisClient;
}

@Module({
  controllers: [HealthController, ReadinessController],
  providers: [
    { provide: DATA_SOURCE, useValue: AppDataSource },
    { provide: REDIS_CLIENT, useFactory: () => getRedisClient() },
  ],
})
export class HealthModule {}
