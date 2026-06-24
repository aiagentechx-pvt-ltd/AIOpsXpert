import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  ASSET_REPOSITORY,
  AssetRepository,
  PROCEDURE_REPOSITORY,
  ProcedureRepository,
  Procedure,
  ProcedureStatus,
} from '@aiopsxpert/domain';

export interface ProcedureRecommendation {
  procedureId: string;
  title: string;
  estimatedDurationMinutes?: number;
  requiredTools?: string[];
  safetyWarnings?: string[];
  relevanceReason: string;
}

/**
 * Recommends relevant procedures for an asset when an anomaly or
 * predictive risk is detected. Matches by asset category and procedure tags.
 */
@Injectable()
export class ProcedureRecommendationService {
  private readonly logger = new Logger(ProcedureRecommendationService.name);

  constructor(
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(PROCEDURE_REPOSITORY)
    private readonly procedureRepo: ProcedureRepository,
  ) {}

  async recommendForAnomaly(
    tenantId: string,
    assetId: string,
    readingType: string,
    limit = 3,
  ): Promise<ProcedureRecommendation[]> {
    const asset = await this.assetRepo.findById(tenantId, assetId);
    if (!asset) return [];

    const procedures = await this.procedureRepo.findByAssetCategory(tenantId, asset.categoryId);
    const published = procedures.filter(p => p.status === ProcedureStatus.Published);

    // Score by tag relevance to the reading type
    const scored = published.map(p => ({
      procedure: p,
      score: this.scoreRelevance(p, readingType),
    }));

    scored.sort((a, b) => b.score - a.score);

    return scored
      .slice(0, limit)
      .filter(item => item.score > 0)
      .map(item => ({
        procedureId: item.procedure.id,
        title: item.procedure.title,
        estimatedDurationMinutes: item.procedure.estimatedDurationMinutes,
        requiredTools: item.procedure.requiredTools,
        safetyWarnings: item.procedure.safetyWarnings,
        relevanceReason: this.describeRelevance(item.procedure, readingType),
      }));
  }

  private scoreRelevance(procedure: Procedure, readingType: string): number {
    const key = readingType.toLowerCase();
    const tags = (procedure.tags ?? []).map(t => t.toLowerCase());
    const titleWords = procedure.title.toLowerCase().split(/\s+/);

    let score = 1; // baseline: any published procedure for this asset category is relevant

    const keywords = this.extractKeywords(key);
    for (const kw of keywords) {
      if (tags.some(t => t.includes(kw))) score += 3;
      if (titleWords.some(w => w.includes(kw))) score += 2;
      if (procedure.description?.toLowerCase().includes(kw)) score += 1;
    }

    return score;
  }

  private extractKeywords(readingType: string): string[] {
    const map: Record<string, string[]> = {
      vibr: ['vibration', 'bearing', 'alignment', 'balance'],
      vibration: ['vibration', 'bearing', 'alignment', 'balance'],
      temp: ['temperature', 'cooling', 'thermal', 'overheat', 'lubrication'],
      temperature: ['temperature', 'cooling', 'thermal', 'overheat', 'lubrication'],
      current: ['electrical', 'motor', 'winding', 'insulation'],
      amp: ['electrical', 'motor', 'winding'],
      pressure: ['hydraulic', 'pneumatic', 'seal', 'leak', 'filter'],
      oil: ['lubrication', 'oil', 'filter'],
      lube: ['lubrication', 'oil', 'filter'],
      speed: ['belt', 'coupling', 'alignment'],
      rpm: ['belt', 'coupling', 'alignment'],
    };

    for (const [key, kws] of Object.entries(map)) {
      if (readingType.includes(key)) return kws;
    }
    return ['maintenance', 'inspection'];
  }

  private describeRelevance(procedure: Procedure, readingType: string): string {
    const key = readingType.toLowerCase();
    if (key.includes('vibr')) return 'Relevant to vibration anomaly — covers bearing and alignment checks';
    if (key.includes('temp')) return 'Relevant to thermal anomaly — covers cooling and lubrication';
    if (key.includes('current') || key.includes('amp')) return 'Relevant to electrical anomaly — covers motor and winding inspection';
    if (key.includes('pressure')) return 'Relevant to pressure anomaly — covers hydraulic/pneumatic systems';
    if (key.includes('oil') || key.includes('lube')) return 'Relevant to lubrication anomaly — covers oil sampling and replacement';
    return `Recommended procedure for ${procedure.category} maintenance on this asset category`;
  }
}
