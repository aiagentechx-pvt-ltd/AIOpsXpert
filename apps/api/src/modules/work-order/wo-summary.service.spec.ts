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

function makeLlm(text: string) {
  return {
    complete: vi.fn().mockResolvedValue({ text }),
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
    expect(result.summary).toContain('???');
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
});
