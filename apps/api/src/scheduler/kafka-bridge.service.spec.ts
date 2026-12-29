import { describe, expect, it, vi } from 'vitest';
import { KafkaBridgeService } from './kafka-bridge.service';
import { StandardEventType } from '@aiopsxpert/domain';
import { Job, type JobQueue, type JobsOptions, type Queue } from 'bullmq';

function makeQueue() {
  return {
    add: vi.fn().mockResolvedValue({ id: 'job_1' }),
  } as unknown as Queue;
}

/** Creates each job with BullMQ's own `Job`, which refuses an id it does not accept. Needs no Redis. */
function makeQueueWithoutRedis() {
  const jobQueue = {
    toKey: (type: string) => type,
    qualifiedName: 'test-queue',
    opts: {},
    backend: { addJob: async (_job: unknown, jobId: string) => jobId },
  } as unknown as JobQueue;
  const jobs: Job[] = [];
  const add = async (name: string, data: unknown, options?: JobsOptions) => {
    const job = await Job.create(jobQueue, name, data, options);
    jobs.push(job);
    return job;
  };
  return { jobs, queue: { add } as unknown as Queue };
}

function makeBus() {
  const handlers = new Map<string, (e: unknown) => Promise<void>>();
  return {
    handlers,
    subscribe: vi.fn((eventType: string, handler: (e: unknown) => Promise<void>) => {
      handlers.set(eventType, handler);
    }),
    async publish(event: unknown) {
      const e = event as { eventType: string };
      const h = handlers.get(e.eventType);
      if (h) await h(event);
    },
    async fire(eventType: string, event: unknown) {
      const h = handlers.get(eventType);
      if (!h) throw new Error(`no handler for ${eventType}`);
      await h(event);
    },
  };
}

describe('KafkaBridgeService', () => {
  it('subscribes to WorkOrderCreated and SlaBreached on init', () => {
    const bus = makeBus();
    const queue = makeQueue();
    const bridge = new KafkaBridgeService(bus as never, queue);
    bridge.onModuleInit();
    expect(bus.subscribe).toHaveBeenCalledTimes(2);
    expect(bus.handlers.has(StandardEventType.WorkOrderCreated)).toBe(true);
    expect(bus.handlers.has(StandardEventType.SlaBreached)).toBe(true);
  });

  it('enqueues notification.send for WorkOrderCreated with a deterministic jobId', async () => {
    const bus = makeBus();
    const queue = makeQueue();
    new KafkaBridgeService(bus as never, queue).onModuleInit();
    await bus.fire(StandardEventType.WorkOrderCreated, {
      id: 'evt_abc',
      tenantId: 't1',
      eventType: StandardEventType.WorkOrderCreated,
      correlationId: 'corr_1',
      payload: { workOrderId: 'wo_1' },
    });
    expect(queue.add).toHaveBeenCalledOnce();
    const [name, data, opts] = (queue.add as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(name).toBe('notification.send');
    expect((data as { kind: string }).kind).toBe('wo_created');
    expect((opts as { jobId: string }).jobId).toBe('notification.send-evt_abc');
  });

  it.each([
    { event: StandardEventType.WorkOrderCreated, jobId: 'notification.send-evt_abc' },
    { event: StandardEventType.SlaBreached, jobId: 'escalation.notify-evt_abc' },
  ])('#353 TC1 BullMQ accepts the job id of a $event event', async ({ event, jobId }) => {
    const bus = makeBus();
    const { jobs, queue } = makeQueueWithoutRedis();
    new KafkaBridgeService(bus as never, queue).onModuleInit();

    await bus.fire(event, { id: 'evt_abc', tenantId: 't1', eventType: event, correlationId: 'corr_1', payload: {} });

    expect(jobs.map((job) => job.id)).toEqual([jobId]);
  });

  it('#353 TC2 the same event gives the same job id, and another event a different one', async () => {
    const bus = makeBus();
    const queue = makeQueue();
    new KafkaBridgeService(bus as never, queue).onModuleInit();
    const event = {
      id: 'evt_same',
      tenantId: 't1',
      eventType: StandardEventType.WorkOrderCreated,
      correlationId: 'corr_2',
      payload: {},
    };
    await bus.fire(StandardEventType.WorkOrderCreated, event);
    await bus.fire(StandardEventType.WorkOrderCreated, event);
    await bus.fire(StandardEventType.WorkOrderCreated, { ...event, id: 'evt_other' });
    const calls = (queue.add as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const ids = calls.map((c) => (c[2] as { jobId: string }).jobId);
    expect(ids).toEqual(['notification.send-evt_same', 'notification.send-evt_same', 'notification.send-evt_other']);
  });

  it('SlaBreached uses elevated priority (2)', async () => {
    const bus = makeBus();
    const queue = makeQueue();
    new KafkaBridgeService(bus as never, queue).onModuleInit();
    await bus.fire(StandardEventType.SlaBreached, {
      id: 'evt_sla',
      tenantId: 't1',
      eventType: StandardEventType.SlaBreached,
      correlationId: 'corr_3',
      payload: { taskId: 't_1' },
    });
    const [name, , opts] = (queue.add as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(name).toBe('escalation.notify');
    expect((opts as { priority: number }).priority).toBe(2);
  });
});
