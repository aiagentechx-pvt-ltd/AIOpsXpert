import { Controller, Get, HttpCode, Inject, ServiceUnavailableException, Logger } from '@nestjs/common';
import { Public } from '../../common/guards/auth.guard';
import { DataSource } from 'typeorm';
import type Redis from 'ioredis';

export const DATA_SOURCE = 'HEALTH_DATA_SOURCE';
export const REDIS_CLIENT = 'HEALTH_REDIS_CLIENT';

interface DependencyCheck {
  name: string;
  status: 'up' | 'down' | 'skipped';
  latencyMs?: number;
  error?: string;
}

/**
 * Liveness probe: returns 200 as long as the process can answer.
 * Used by Docker HEALTHCHECK and load balancer health endpoints.
 *
 * Liveness must NOT check downstream dependencies — restarting the API does not heal
 * a downed Postgres. Use /readiness for dependency checks.
 */
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  liveness() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'aiopsxpert-api',
      version: process.env.APP_VERSION ?? 'dev',
    };
  }
}

/**
 * Readiness probe: returns 200 only if every required dependency is reachable.
 * Returns 503 with a per-dependency breakdown when something is down.
 *
 * Kubernetes/load balancers use this to route traffic only to ready pods,
 * and the deploy workflow blocks promotion until this returns 200.
 */
@Controller('readiness')
export class ReadinessController {
  private readonly logger = new Logger(ReadinessController.name);

  constructor(
    @Inject(DATA_SOURCE) private readonly dataSource: DataSource | null,
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  @Public()
  @Get()
  @HttpCode(200)
  async readiness() {
    const checks: DependencyCheck[] = [];

    checks.push(await this.checkDatabase());
    checks.push(await this.checkRedis());

    const failed = checks.filter((c) => c.status === 'down');
    const response = {
      status: failed.length === 0 ? 'ready' : 'not_ready',
      timestamp: new Date().toISOString(),
      checks,
    };

    if (failed.length > 0) {
      this.logger.warn(`Readiness failed: ${failed.map((c) => c.name).join(', ')}`);
      throw new ServiceUnavailableException(response);
    }

    return response;
  }

  private async checkDatabase(): Promise<DependencyCheck> {
    if (!this.dataSource) {
      return { name: 'postgres', status: 'skipped' };
    }
    const start = Date.now();
    try {
      if (!this.dataSource.isInitialized) {
        await this.dataSource.initialize();
      }
      await this.dataSource.query('SELECT 1');
      return { name: 'postgres', status: 'up', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        name: 'postgres',
        status: 'down',
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async checkRedis(): Promise<DependencyCheck> {
    if (!this.redis) {
      return { name: 'redis', status: 'skipped' };
    }
    const start = Date.now();
    try {
      const pong = await this.redis.ping();
      if (pong !== 'PONG') {
        throw new Error(`Unexpected PING response: ${pong}`);
      }
      return { name: 'redis', status: 'up', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        name: 'redis',
        status: 'down',
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
