import { Procedure, ProcedureStep, ProcedureCategory } from './interfaces';

export interface ProcedureRepository {
  create(procedure: Procedure): Promise<Procedure>;
  findByTenant(tenantId: string): Promise<Procedure[]>;
  findById(tenantId: string, id: string): Promise<Procedure | null>;
  findByAssetCategory(tenantId: string, assetCategoryId: string): Promise<Procedure[]>;
  findByTags(tenantId: string, tags: string[]): Promise<Procedure[]>;
  publish(tenantId: string, id: string): Promise<Procedure>;
  archive(tenantId: string, id: string): Promise<Procedure>;
  incrementVersion(tenantId: string, id: string): Promise<Procedure>;
  update(tenantId: string, id: string, updates: Partial<Omit<Procedure, 'id' | 'tenantId'>>): Promise<Procedure>;

  // Steps
  createStep(step: ProcedureStep): Promise<ProcedureStep>;
  findStepsByProcedure(tenantId: string, procedureId: string): Promise<ProcedureStep[]>;
  updateStep(tenantId: string, id: string, updates: Partial<Omit<ProcedureStep, 'id' | 'tenantId'>>): Promise<ProcedureStep>;
  deleteStep(tenantId: string, id: string): Promise<void>;
  reorderSteps(tenantId: string, procedureId: string, orderedIds: string[]): Promise<void>;
}
