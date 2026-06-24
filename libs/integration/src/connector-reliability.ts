/**
 * Connector reliability primitives — DLQ (Dead Letter Queue) + Heartbeat.
 *
 * Every outbound connector call that fails exhausts its retries and lands in
 * the DLQ.  A background poller re-drives DLQ items at an exponentially
 * increasing interval up to `maxRetries`.  After the final retry failure the
 * item is marked `dead` and an alert event is emitted.
 *
 * The heartbeat contract:
 *   - Each connector registers itself with the ConnectorHeartbeatManager.
 *   - It calls `beat()` after every successful outbound delivery.
 *   - The manager detects stale connectors (no beat for > `timeoutMs`) and
 *     emits a `connector.stale` event so on-call engineers are paged.
 */

// ─── DLQ ─────────────────────────────────────────────────────────────────────

export type DlqItemStatus = 'pending' | 'retrying' | 'dead' | 'recovered';

export interface DlqItem<T = unknown> {
  id: string;
  connectorName: string;
  tenantId: string;
  payload: T;
  error: string;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: Date;
  status: DlqItemStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface DlqStore<T = unknown> {
  push(item: Omit<DlqItem<T>, 'id' | 'createdAt' | 'updatedAt'>): Promise<DlqItem<T>>;
  peekDue(now: Date, limit: number): Promise<DlqItem<T>[]>;
  update(id: string, patch: Partial<Pick<DlqItem<T>, 'status' | 'attempts' | 'nextRetryAt' | 'updatedAt'>>): Promise<void>;
  listDead(tenantId?: string): Promise<DlqItem<T>[]>;
}

/** In-memory DLQ store — swap for a Postgres-backed impl in production. */
export class InMemoryDlqStore<T = unknown> implements DlqStore<T> {
  private readonly items = new Map<string, DlqItem<T>>();
  private seq = 0;

  async push(item: Omit<DlqItem<T>, 'id' | 'createdAt' | 'updatedAt'>): Promise<DlqItem<T>> {
    const now = new Date();
    const full: DlqItem<T> = { ...item, id: `dlq-${++this.seq}`, createdAt: now, updatedAt: now };
    this.items.set(full.id, full);
    return full;
  }

  async peekDue(now: Date, limit: number): Promise<DlqItem<T>[]> {
    return [...this.items.values()]
      .filter(i => (i.status === 'pending' || i.status === 'retrying') && i.nextRetryAt <= now)
      .slice(0, limit);
  }

  async update(id: string, patch: Partial<DlqItem<T>>): Promise<void> {
    const item = this.items.get(id);
    if (item) Object.assign(item, patch, { updatedAt: new Date() });
  }

  async listDead(tenantId?: string): Promise<DlqItem<T>[]> {
    return [...this.items.values()].filter(i => i.status === 'dead' && (!tenantId || i.tenantId === tenantId));
  }
}

export type DlqDeliveryFn<T> = (item: DlqItem<T>) => Promise<void>;

export interface DlqOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  pollIntervalMs?: number;
}

/**
 * DLQ manager.  Call `enqueue()` when a connector delivery fails after all
 * inline retries.  Start the background poller with `startPoller()`.
 */
export class ConnectorDlq<T = unknown> {
  private readonly maxAttempts: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly pollIntervalMs: number;
  private pollerHandle: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly store: DlqStore<T>,
    private readonly delivery: DlqDeliveryFn<T>,
    private readonly onDead?: (item: DlqItem<T>) => void,
    opts: DlqOptions = {},
  ) {
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.baseDelayMs = opts.baseDelayMs ?? 30_000;   // 30 s
    this.maxDelayMs = opts.maxDelayMs ?? 3_600_000;  // 1 h
    this.pollIntervalMs = opts.pollIntervalMs ?? 60_000;
  }

  async enqueue(connectorName: string, tenantId: string, payload: T, error: string): Promise<DlqItem<T>> {
    return this.store.push({
      connectorName,
      tenantId,
      payload,
      error,
      attempts: 0,
      maxAttempts: this.maxAttempts,
      status: 'pending',
      nextRetryAt: this.nextRetry(0),
    });
  }

  /** Start background retry poller. Call once at module init. */
  startPoller(): void {
    if (this.pollerHandle) return;
    this.pollerHandle = setInterval(() => void this.poll(), this.pollIntervalMs);
  }

  stopPoller(): void {
    if (this.pollerHandle) {
      clearInterval(this.pollerHandle);
      this.pollerHandle = null;
    }
  }

  async poll(): Promise<void> {
    const due = await this.store.peekDue(new Date(), 20);
    for (const item of due) {
      await this.store.update(item.id, { status: 'retrying' });
      try {
        await this.delivery(item);
        await this.store.update(item.id, { status: 'recovered' });
      } catch (err: any) {
        const attempts = item.attempts + 1;
        if (attempts >= item.maxAttempts) {
          await this.store.update(item.id, { status: 'dead', attempts });
          this.onDead?.(item);
        } else {
          await this.store.update(item.id, {
            status: 'pending',
            attempts,
            nextRetryAt: this.nextRetry(attempts),
          });
        }
      }
    }
  }

  async listDead(tenantId?: string): Promise<DlqItem<T>[]> {
    return this.store.listDead(tenantId);
  }

  private nextRetry(attempts: number): Date {
    const delayMs = Math.min(this.baseDelayMs * 2 ** attempts, this.maxDelayMs);
    return new Date(Date.now() + delayMs);
  }
}

// ─── Heartbeat ────────────────────────────────────────────────────────────────

export interface HeartbeatEntry {
  connectorName: string;
  lastBeatAt: Date;
  consecutiveFailures: number;
  isHealthy: boolean;
}

export type HeartbeatAlertFn = (entry: HeartbeatEntry) => void;

export interface HeartbeatOptions {
  /** How long without a beat before the connector is considered stale (ms). */
  timeoutMs?: number;
  /** How often to check for stale connectors (ms). */
  checkIntervalMs?: number;
}

/**
 * Tracks connector liveness via periodic "beats".  Connectors call `beat()`
 * after every successful delivery.  A background checker fires `onStale`
 * when a connector hasn't beaten within `timeoutMs`.
 */
export class ConnectorHeartbeatManager {
  private readonly registry = new Map<string, HeartbeatEntry>();
  private readonly timeoutMs: number;
  private readonly checkIntervalMs: number;
  private checkerHandle: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly onStale: HeartbeatAlertFn,
    opts: HeartbeatOptions = {},
  ) {
    this.timeoutMs = opts.timeoutMs ?? 5 * 60_000;       // 5 min default
    this.checkIntervalMs = opts.checkIntervalMs ?? 60_000;
  }

  register(connectorName: string): void {
    this.registry.set(connectorName, {
      connectorName,
      lastBeatAt: new Date(),
      consecutiveFailures: 0,
      isHealthy: true,
    });
  }

  beat(connectorName: string): void {
    const entry = this.registry.get(connectorName);
    if (entry) {
      entry.lastBeatAt = new Date();
      entry.consecutiveFailures = 0;
      entry.isHealthy = true;
    }
  }

  recordFailure(connectorName: string): void {
    const entry = this.registry.get(connectorName);
    if (entry) {
      entry.consecutiveFailures += 1;
      if (entry.consecutiveFailures >= 3) entry.isHealthy = false;
    }
  }

  startChecker(): void {
    if (this.checkerHandle) return;
    this.checkerHandle = setInterval(() => this.check(), this.checkIntervalMs);
  }

  stopChecker(): void {
    if (this.checkerHandle) {
      clearInterval(this.checkerHandle);
      this.checkerHandle = null;
    }
  }

  check(): void {
    const cutoff = new Date(Date.now() - this.timeoutMs);
    for (const entry of this.registry.values()) {
      if (entry.lastBeatAt < cutoff || !entry.isHealthy) {
        this.onStale(entry);
      }
    }
  }

  status(): HeartbeatEntry[] {
    return [...this.registry.values()];
  }

  isHealthy(connectorName: string): boolean {
    return this.registry.get(connectorName)?.isHealthy ?? false;
  }
}

// ─── Reliable connector wrapper ───────────────────────────────────────────────

/**
 * Wraps any Connector with DLQ enqueue on failure and heartbeat tracking.
 *
 * Usage:
 *   const reliable = new ReliableConnector(whatsappConnector, dlq, heartbeat, 'whatsapp');
 *   await reliable.sendOutbound(payload);  // auto-enqueues to DLQ on failure
 */
export class ReliableConnector {
  constructor(
    private readonly inner: { sendOutbound(data: any): Promise<any> },
    private readonly dlq: ConnectorDlq<any>,
    private readonly heartbeat: ConnectorHeartbeatManager,
    private readonly connectorName: string,
    private readonly tenantId: string = 'system',
  ) {
    heartbeat.register(connectorName);
  }

  async sendOutbound(data: any): Promise<any> {
    try {
      const result = await this.inner.sendOutbound(data);
      this.heartbeat.beat(this.connectorName);
      return result;
    } catch (err: any) {
      this.heartbeat.recordFailure(this.connectorName);
      await this.dlq.enqueue(this.connectorName, this.tenantId, data, err.message ?? String(err));
      throw err;
    }
  }
}
