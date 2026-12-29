import { describe, expect, it, vi } from 'vitest';
import { AiDraftService } from './ai-draft.service';

function makeLlm(text: string) {
  return {
    complete: vi.fn().mockResolvedValue({ text }),
    embed: vi.fn(),
  } as unknown as import('@aiopsxpert/ai').LlmRouter;
}

function makeAssetRepo(searchHits: Array<{ id: string }> = []) {
  return {
    searchByName: vi.fn().mockResolvedValue(searchHits),
  } as unknown as import('@aiopsxpert/domain').AssetRepository;
}

function makePartsRepo(searchHits: Array<{ id: string }> = []) {
  return {
    searchByName: vi.fn().mockResolvedValue(searchHits),
  } as unknown as import('@aiopsxpert/domain').SparePartRepository;
}

describe('AiDraftService', () => {
  it('parses a valid JSON response into a WoDraftResult', async () => {
    const llm = makeLlm(
      JSON.stringify({
        title: 'Compressor grinding noise — shed 2',
        type: 'corrective',
        priority: 'high',
        suggestedAssetName: null,
        suggestedParts: [{ partName: 'Bearing 6204-2RS', qty: 1, reason: 'Likely bearing wear' }],
        confidence: 0.82,
        rationale: 'Grinding noise pattern matches bearing failure.',
      }),
    );
    const svc = new AiDraftService(llm, makeAssetRepo(), makePartsRepo());
    const result = await svc.draft('t1', { description: 'compressor making grinding noise' });
    expect(result.title).toMatch(/compressor/i);
    expect(result.type).toBe('corrective');
    expect(result.priority).toBe('high');
    expect(result.suggestedParts).toHaveLength(1);
    expect(result.confidence).toBeCloseTo(0.82, 2);
  });

  it('strips ```json fences before parsing', async () => {
    const wrapped =
      '```json\n' +
      JSON.stringify({
        title: 'X',
        type: 'inspection',
        priority: 'low',
        suggestedAssetName: null,
        suggestedParts: [],
        confidence: 0.4,
      }) +
      '\n```';
    const svc = new AiDraftService(makeLlm(wrapped), makeAssetRepo(), makePartsRepo());
    const result = await svc.draft('t1', { description: 'fence test' });
    expect(result.title).toBe('X');
    expect(result.priority).toBe('low');
  });

  it('throws AI_DRAFT_PARSE_FAILED on unparseable output', async () => {
    const svc = new AiDraftService(makeLlm('not json at all'), makeAssetRepo(), makePartsRepo());
    await expect(svc.draft('t1', { description: 'x' })).rejects.toThrow(/AI_DRAFT_PARSE_FAILED/);
  });

  it('hydrates asset hint via repository search', async () => {
    const llm = makeLlm(
      JSON.stringify({
        title: 'Pump issue',
        type: 'corrective',
        priority: 'medium',
        suggestedAssetName: 'Pump A12',
        suggestedParts: [],
        confidence: 0.7,
      }),
    );
    const assetRepo = makeAssetRepo([{ id: 'asset_pump_a12' }]);
    const svc = new AiDraftService(llm, assetRepo, makePartsRepo());
    const result = await svc.draft('t1', { description: 'pump leak' });
    expect(result.suggestedAssetId).toBe('asset_pump_a12');
  });

  it('clamps confidence into [0,1]', async () => {
    const llm = makeLlm(
      JSON.stringify({
        title: 'Y',
        type: 'inspection',
        priority: 'low',
        suggestedAssetName: null,
        suggestedParts: [],
        confidence: 5,
      }),
    );
    const svc = new AiDraftService(llm, makeAssetRepo(), makePartsRepo());
    const result = await svc.draft('t1', { description: 'x' });
    expect(result.confidence).toBe(1);
  });
});
