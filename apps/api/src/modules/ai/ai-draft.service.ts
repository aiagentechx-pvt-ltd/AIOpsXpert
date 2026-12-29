import { Inject, Injectable, Logger } from '@nestjs/common';
import { ASSET_REPOSITORY, AssetRepository, SPARE_PART_REPOSITORY, SparePartRepository, WoDraftResult } from '@aiopsxpert/domain';
import { LlmRouter } from '@aiopsxpert/ai';
import { LLM_ROUTER } from './ai.tokens';

export interface DraftWorkOrderInput {
  description: string;
  photoUrl?: string;
  siteId?: string;
  assetHint?: string;
}

const SYSTEM_PROMPT = `You are a maintenance work-order assistant. Given a free-text description from
a field technician, return a JSON object describing the work order. The JSON must match this shape exactly:
{
  "title": string (max 80 chars),
  "type": "corrective" | "preventive" | "inspection" | "calibration",
  "priority": "low" | "medium" | "high" | "critical",
  "suggestedAssetName": string | null,
  "suggestedParts": [{ "partName": string, "qty": number, "reason": string }],
  "confidence": number between 0 and 1,
  "rationale": string explaining your reasoning briefly
}
Respond with JSON only. No markdown fences, no preamble.`;

/**
 * AI WO drafting — turns voice/text into a structured work-order draft using the
 * tenant's configured LLM via LlmRouter. PII redaction, cost cap, and routing
 * fallback are handled by the router; this service stays a thin orchestrator.
 *
 * The structured-output strategy is JSON-only prompting plus a defensive parse.
 * Some providers support tool/JSON-mode natively — that's a future tightening,
 * not a blocker for v1.
 */
@Injectable()
export class AiDraftService {
  private readonly logger = new Logger(AiDraftService.name);

  constructor(
    @Inject(LLM_ROUTER) private readonly llm: LlmRouter,
    @Inject(ASSET_REPOSITORY) private readonly assetRepo: AssetRepository,
    @Inject(SPARE_PART_REPOSITORY) private readonly partsRepo: SparePartRepository,
  ) {}

  async draft(tenantId: string, input: DraftWorkOrderInput): Promise<WoDraftResult> {
    const userPrompt = this.buildUserPrompt(input);

    const resp = await this.llm.complete({
      tenantId,
      featureKey: 'wo_drafting',
      request: {
        // The model is overridden by the routing chain — this is a placeholder that
        // some providers require to be non-empty.
        model: 'claude-sonnet-4-6',
        maxTokens: 800,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      },
    });

    const parsed = this.parseDraftJson(tenantId, resp.text);
    return this.hydrate(tenantId, parsed, input);
  }

  private buildUserPrompt(input: DraftWorkOrderInput): string {
    const lines = [`Description: ${input.description}`];
    if (input.assetHint) lines.push(`Asset hint: ${input.assetHint}`);
    if (input.siteId) lines.push(`Site: ${input.siteId}`);
    if (input.photoUrl) lines.push(`Attached photo: ${input.photoUrl}`);
    return lines.join('\n');
  }

  private parseDraftJson(tenantId: string, text: string): RawDraft {
    let body = text.trim();
    // Some providers wrap JSON in ```json fences despite instructions — strip them.
    if (body.startsWith('```')) {
      body = body
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```$/, '')
        .trim();
    }
    let raw: RawDraft;
    try {
      raw = JSON.parse(body) as RawDraft;
    } catch (err) {
      // The parse error quotes the answer, so neither the log nor the thrown error may carry it.
      this.logger.warn(`The AI draft for tenant ${tenantId} is not valid JSON (${text.length} characters).`);
      throw new Error('AI_DRAFT_PARSE_FAILED');
    }
    if (!raw.title || !raw.type || !raw.priority) {
      throw new Error('AI_DRAFT_MISSING_FIELDS');
    }
    return raw;
  }

  private async hydrate(tenantId: string, raw: RawDraft, input: DraftWorkOrderInput): Promise<WoDraftResult> {
    let suggestedAssetId: string | undefined;
    if (raw.suggestedAssetName) {
      try {
        const candidates = await (
          this.assetRepo as unknown as { searchByName?: (t: string, q: string) => Promise<Array<{ id: string }>> }
        ).searchByName?.(tenantId, raw.suggestedAssetName);
        suggestedAssetId = candidates?.[0]?.id;
      } catch {
        // Asset hint is best-effort — never block the draft.
      }
    }

    const suggestedParts: WoDraftResult['suggestedParts'] = [];
    for (const p of raw.suggestedParts ?? []) {
      let partId: string | undefined;
      try {
        const candidates = await (
          this.partsRepo as unknown as { searchByName?: (t: string, q: string) => Promise<Array<{ id: string }>> }
        ).searchByName?.(tenantId, p.partName);
        partId = candidates?.[0]?.id;
      } catch {
        /* best-effort */
      }
      suggestedParts.push({ partId, partName: p.partName, qty: p.qty, reason: p.reason });
    }

    return {
      title: raw.title.slice(0, 80),
      type: raw.type,
      priority: raw.priority,
      suggestedAssetId,
      suggestedParts,
      confidence: typeof raw.confidence === 'number' ? Math.max(0, Math.min(1, raw.confidence)) : 0.5,
      rationale: raw.rationale,
    };
  }
}

interface RawDraft {
  title: string;
  type: 'corrective' | 'preventive' | 'inspection' | 'calibration';
  priority: 'low' | 'medium' | 'high' | 'critical';
  suggestedAssetName: string | null;
  suggestedParts?: Array<{ partName: string; qty: number; reason: string }>;
  confidence: number;
  rationale?: string;
}
