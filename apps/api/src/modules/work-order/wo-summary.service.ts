import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { WORK_ORDER_REPOSITORY, WorkOrderRepository, WoSummaryResult } from '@aiopsxpert/domain';
import { CacheService } from '@aiopsxpert/cache';
import { LlmRouter } from '@aiopsxpert/ai';
import { LLM_ROUTER } from '../ai/ai.tokens';

const TTL_SECONDS = 86_400; // 24h

const SYSTEM_PROMPT = `You are a maintenance supervisor's assistant. Summarise a completed work order
into a JSON object with this exact shape:
{
  "inferredRootCause": string,
  "keyEvents": [{ "at": ISO-8601 string, "label": string }],
  "timeToResolveHours": number | null,
  "partsUsed": [{ "partId": string, "name": string, "qty": number }],
  "summary": string (max 280 chars)
}
Respond with JSON only. No markdown fences.`;

@Injectable()
export class WoSummaryService {
  private readonly logger = new Logger(WoSummaryService.name);
  private readonly cache: CacheService;

  constructor(
    @Inject(WORK_ORDER_REPOSITORY) private readonly woRepo: WorkOrderRepository,
    @Inject(LLM_ROUTER) private readonly llm: LlmRouter,
  ) {
    this.cache = CacheService.create();
  }

  async getSummary(tenantId: string, woId: string): Promise<WoSummaryResult> {
    const wo = await this.woRepo.findById(tenantId, woId);
    if (!wo) throw new NotFoundException(`Work order ${woId} not found`);

    const cacheKey = this.cacheKey(woId, wo.version);
    const cached = await this.cache.get<WoSummaryResult>(cacheKey);
    if (cached) return cached;

    const summary = await this.computeSummary(tenantId, wo as unknown as Record<string, unknown>);
    await this.cache.set(cacheKey, summary, TTL_SECONDS);
    return summary;
  }

  async regenerate(tenantId: string, woId: string, feedback?: string): Promise<WoSummaryResult> {
    const wo = await this.woRepo.findById(tenantId, woId);
    if (!wo) throw new NotFoundException(`Work order ${woId} not found`);

    const summary = await this.computeSummary(tenantId, wo as unknown as Record<string, unknown>, feedback);
    const cacheKey = this.cacheKey(woId, wo.version);
    await this.cache.set(cacheKey, summary, TTL_SECONDS);
    return summary;
  }

  private cacheKey(woId: string, version?: number): string {
    const stamp = version !== undefined ? String(version) : 'unknown';
    return `wo:summary:${woId}:${stamp}`;
  }

  private async computeSummary(tenantId: string, wo: Record<string, unknown>, feedback?: string): Promise<WoSummaryResult> {
    const userPrompt = this.buildPrompt(wo, feedback);

    const resp = await this.llm.complete({
      tenantId,
      featureKey: 'wo_summary',
      request: {
        model: 'claude-sonnet-4-6',
        maxTokens: 600,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      },
    });

    return this.parseSummary(resp.text, wo as { id: string });
  }

  private buildPrompt(wo: Record<string, unknown>, feedback?: string): string {
    const bits = [
      `Work order: ${JSON.stringify({
        id: wo.id,
        title: wo.title,
        type: wo.type,
        priority: wo.priority,
        status: wo.status,
        createdAt: wo.createdAt,
        completedAt: wo.completedAt,
        assetId: wo.assetId,
        description: wo.description,
      })}`,
    ];
    if (Array.isArray((wo as { tasks?: unknown[] }).tasks)) {
      bits.push(`Tasks: ${JSON.stringify((wo as { tasks: unknown[] }).tasks)}`);
    }
    if (Array.isArray((wo as { partsUsed?: unknown[] }).partsUsed)) {
      bits.push(`Parts used: ${JSON.stringify((wo as { partsUsed: unknown[] }).partsUsed)}`);
    }
    if (feedback) bits.push(`Reviewer feedback to incorporate: ${feedback}`);
    return bits.join('\n\n');
  }

  private parseSummary(text: string, wo: { id: string }): WoSummaryResult {
    let body = text.trim();
    if (body.startsWith('```'))
      body = body
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```$/, '')
        .trim();
    let raw: RawSummary;
    try {
      raw = JSON.parse(body) as RawSummary;
    } catch {
      this.logger.warn(`WO summary JSON parse failed for ${wo.id}; returning a fallback shape.`);
      return {
        woId: wo.id,
        inferredRootCause: 'Unknown',
        keyEvents: [],
        partsUsed: [],
        summary: text.slice(0, 280),
        computedAt: new Date(),
      };
    }
    return {
      woId: wo.id,
      inferredRootCause: raw.inferredRootCause ?? 'Unknown',
      keyEvents: (raw.keyEvents ?? []).map((e) => ({ at: new Date(e.at), label: e.label })),
      timeToResolveHours: raw.timeToResolveHours ?? undefined,
      partsUsed: raw.partsUsed ?? [],
      summary: raw.summary ?? '',
      computedAt: new Date(),
    };
  }
}

interface RawSummary {
  inferredRootCause?: string;
  keyEvents?: Array<{ at: string; label: string }>;
  timeToResolveHours?: number | null;
  partsUsed?: Array<{ partId: string; name: string; qty: number }>;
  summary?: string;
}
