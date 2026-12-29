import { inspect } from 'node:util';
import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WoSummaryService } from './wo-summary.service';

const mockWo = {
  id: 'wo_1',
  title: 'Compressor service',
  type: 'corrective',
  priority: 'high',
  status: 'completed',
  createdAt: new Date('2026-04-01T08:00:00Z'),
  completedAt: new Date('2026-04-01T11:30:00Z'),
  updatedAt: new Date('2026-04-01T11:30:00Z'),
  assetId: 'asset_compressor_a',
  description: 'Compressor stopped during shift A.',
  tasks: [
    { name: 'Inspect bearings', status: 'done' },
    { name: 'Replace seal', status: 'done' },
  ],
  partsUsed: [{ partId: 'p_seal', name: 'Oil Seal', qty: 2 }],
};

function makeWoRepo() {
  return {
    findById: vi.fn().mockResolvedValue(mockWo),
  } as unknown as import('@aiopsxpert/domain').WorkOrderRepository;
}

/** Gives the answers in order; the last one repeats. */
function makeLlm(...answers: string[]) {
  const lastAnswer = answers.at(-1);
  return {
    complete: vi.fn(async () => ({ text: answers.shift() ?? lastAnswer })),
    embed: vi.fn(),
  } as unknown as import('@aiopsxpert/ai').LlmRouter;
}

describe('WoSummaryService', () => {
  beforeEach(() => {
    delete process.env.REDIS_URL;
  });

  it('computes and caches a summary on first call', async () => {
    const llm = makeLlm(
      JSON.stringify({
        inferredRootCause: 'Worn oil seal',
        keyEvents: [{ at: '2026-04-01T09:00:00Z', label: 'Inspection found leak' }],
        timeToResolveHours: 3.5,
        partsUsed: [{ partId: 'p_seal', name: 'Oil Seal', qty: 2 }],
        summary: 'Replaced worn oil seal; resolved in 3.5h.',
      }),
    );
    const svc = new WoSummaryService(makeWoRepo(), llm);
    const result1 = await svc.getSummary('t1', 'wo_1');
    const result2 = await svc.getSummary('t1', 'wo_1');
    expect(llm.complete).toHaveBeenCalledOnce(); // cache hit on second call
    expect(result1.inferredRootCause).toBe('Worn oil seal');
    expect(result1.timeToResolveHours).toBe(3.5);
    expect(result2.summary).toBe(result1.summary);
  });

  it('returns a degraded shape when the LLM output is unparseable', async () => {
    const llm = makeLlm('???');
    const svc = new WoSummaryService(makeWoRepo(), llm);
    const result = await svc.getSummary('t1', 'wo_1');
    expect(result.inferredRootCause).toBe('Unknown');
    expect(result.summary).toBe('The summary could not be written. Try again.');
  });

  it('regenerate bypasses cache', async () => {
    const llm = makeLlm(
      JSON.stringify({
        inferredRootCause: 'Initial',
        keyEvents: [],
        timeToResolveHours: 1,
        partsUsed: [],
        summary: 'first',
      }),
    );
    const svc = new WoSummaryService(makeWoRepo(), llm);
    await svc.getSummary('t1', 'wo_1');
    expect(llm.complete).toHaveBeenCalledOnce();
    await svc.regenerate('t1', 'wo_1', 'be more concise');
    expect(llm.complete).toHaveBeenCalledTimes(2);
  });

  describe('with an answer that is not valid JSON', () => {
    const UNREADABLE = 'Hydraulic hose burst';
    const READABLE = JSON.stringify({ inferredRootCause: 'Worn hose', summary: 'Hose replaced.' });

    it('#335 TC1 an unreadable answer is not in the summary or the log', async () => {
      const logMethods = [
        vi.spyOn(Logger.prototype, 'log'),
        vi.spyOn(Logger.prototype, 'warn'),
        vi.spyOn(Logger.prototype, 'error'),
        vi.spyOn(Logger.prototype, 'debug'),
        vi.spyOn(Logger.prototype, 'verbose'),
      ];
      logMethods.forEach((logMethod) => logMethod.mockReset());
      const service = new WoSummaryService(makeWoRepo(), makeLlm(UNREADABLE));

      const firstSummary = await service.getSummary('t1', 'wo_1');
      const regeneratedSummary = await service.regenerate('t1', 'wo_1');

      const unwrittenSummary = {
        woId: 'wo_1',
        inferredRootCause: 'Unknown',
        keyEvents: [],
        partsUsed: [],
        summary: 'The summary could not be written. Try again.',
        computedAt: expect.any(Date),
      };
      expect(firstSummary).toEqual(unwrittenSummary);
      expect(regeneratedSummary).toEqual(unwrittenSummary);
      const logged = logMethods.map((logMethod) => logMethod.mock.calls);
      expect(inspect(logged, { depth: null })).not.toMatch(/Hydraulic|hose|burst/);
    });

    it('#335 TC2 an unreadable answer is not kept', async () => {
      const service = new WoSummaryService(makeWoRepo(), makeLlm(UNREADABLE, READABLE));

      await service.getSummary('t1', 'wo_1');
      const secondSummary = await service.getSummary('t1', 'wo_1');

      expect(secondSummary.summary).toBe('Hose replaced.');
    });

    it('#335 TC3 a saved summary stays when a new one cannot be read', async () => {
      const service = new WoSummaryService(makeWoRepo(), makeLlm(READABLE, UNREADABLE));

      await service.getSummary('t1', 'wo_1');
      const regeneratedSummary = await service.regenerate('t1', 'wo_1');
      const savedSummary = await service.getSummary('t1', 'wo_1');

      expect(regeneratedSummary.summary).toBe('The summary could not be written. Try again.');
      expect(savedSummary.summary).toBe('Hose replaced.');
    });
  });
});
