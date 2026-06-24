import { PmCategoryConfig, IndustryType } from './interfaces';

export interface PmCategoryConfigRepository {
  save(config: PmCategoryConfig): Promise<PmCategoryConfig>;
  findAll(tenantId: string): Promise<PmCategoryConfig[]>;
  findByIndustry(industry: IndustryType): Promise<PmCategoryConfig[]>;
  findByCode(tenantId: string, code: string): Promise<PmCategoryConfig | null>;
}
