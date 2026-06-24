/**
 * @aiopsxpert/cache
 *
 * Thin cache abstraction backed by Redis (ioredis) with an automatic in-memory
 * fallback when REDIS_URL is not set.  All values are serialised as JSON.
 *
 * Usage:
 *   const cache = CacheService.create();                // picks backend from env
 *   await cache.set('key', value, 30);                  // 30-second TTL
 *   const hit = await cache.get<MyType>('key');         // null on miss/error
 *   await cache.del('key');
 *   await cache.flush('prefix:');                       // delete all keys matching prefix
 */

// ─── Backend interface ────────────────────────────────────────────────────────

export interface CacheBackend {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  keys(pattern: string): Promise<string[]>;
  quit(): Promise<void>;
}

// ─── In-memory fallback ───────────────────────────────────────────────────────

interface MemEntry {
  value: string;
  expiresAt: number;
}

export class InMemoryCacheBackend implements CacheBackend {
  private readonly store = new Map<string, MemEntry>();

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async keys(pattern: string): Promise<string[]> {
    const prefix = pattern.replace(/\*/g, '');
    return [...this.store.keys()].filter(k => k.startsWith(prefix));
  }

  async quit(): Promise<void> {
    this.store.clear();
  }
}

// ─── Redis backend ────────────────────────────────────────────────────────────

export class RedisCacheBackend implements CacheBackend {
  private client: import('ioredis').Redis;

  constructor(redisUrl: string) {
    // Dynamically require so the module doesn't blow up when ioredis is absent
    // in environments that don't install it (tests, mobile, web).
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Redis = require('ioredis');
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableReadyCheck: false,
    });
    this.client.on('error', (err: Error) => {
      // Log but don't crash — callers gracefully degrade on null return.
      console.error('[Cache] Redis error:', err.message);
    });
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    try {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } catch {
      // swallow — cache miss is safe
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch {
      // swallow
    }
  }

  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.client.keys(pattern);
    } catch {
      return [];
    }
  }

  async quit(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      // swallow
    }
  }
}

// ─── High-level service ───────────────────────────────────────────────────────

export class CacheService {
  private readonly backend: CacheBackend;

  constructor(backend: CacheBackend) {
    this.backend = backend;
  }

  /** Creates a CacheService from environment. Uses Redis when REDIS_URL is set. */
  static create(redisUrl?: string): CacheService {
    const url = redisUrl ?? process.env.REDIS_URL;
    if (url) {
      return new CacheService(new RedisCacheBackend(url));
    }
    return new CacheService(new InMemoryCacheBackend());
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.backend.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      await this.backend.set(key, JSON.stringify(value), ttlSeconds);
    } catch {
      // cache failure is never fatal
    }
  }

  async del(key: string): Promise<void> {
    await this.backend.del(key);
  }

  /** Delete all keys whose name starts with `prefix`. */
  async flush(prefix: string): Promise<void> {
    const matchingKeys = await this.backend.keys(`${prefix}*`);
    await Promise.all(matchingKeys.map(k => this.backend.del(k)));
  }

  /**
   * Read-through helper.  Computes `factory()` on cache miss, stores the
   * result for `ttlSeconds`, then returns it.
   */
  async getOrSet<T>(key: string, factory: () => Promise<T>, ttlSeconds: number): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await factory();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  async quit(): Promise<void> {
    await this.backend.quit();
  }
}

// ─── Preset TTLs (seconds) — used by callers for consistency ─────────────────

export const CACHE_TTL = {
  dashboardMetrics: 30,
  assetList: 60,
  tenantConfig: 300,    // 5 min
  pmSchedules: 120,
  siteList: 120,
  sparePartStock: 30,
  iotLatest: 10,
} as const;

// ─── Key builders ─────────────────────────────────────────────────────────────

export const cacheKey = {
  dashboard: (tenantId: string) => `dashboard:${tenantId}`,
  assets: (tenantId: string, page = 0) => `assets:${tenantId}:p${page}`,
  assetDetail: (tenantId: string, assetId: string) => `asset:${tenantId}:${assetId}`,
  tenantConfig: (tenantId: string) => `tenantcfg:${tenantId}`,
  pmSchedules: (tenantId: string) => `pm:${tenantId}`,
  sites: (tenantId: string) => `sites:${tenantId}`,
  spareStock: (tenantId: string, partId: string) => `stock:${tenantId}:${partId}`,
  iotLatest: (tenantId: string, deviceId: string) => `iot:latest:${tenantId}:${deviceId}`,
  woList: (tenantId: string, status: string) => `wo:${tenantId}:${status}`,
};
