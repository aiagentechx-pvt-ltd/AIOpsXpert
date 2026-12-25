import type { JsonObject, TenantScoped } from './interfaces';

export type AiSuggestionStatus =
  | 'proposed'
  | 'approved'
  | 'rejected'
  | 'auto_executed'
  | 'expired';

export const AiSuggestionType = {
  CreateWorkOrder: 'create_work_order',
  ReschedulePm: 'reschedule_pm',
  UpdateProcedure: 'update_procedure',
  ReorderSparePart: 'reorder_spare_part',
  CalibrateAsset: 'calibrate_asset',
  EscalateIncident: 'escalate_incident',
  FlagAssetHealth: 'flag_asset_health',
  PredictiveWorkOrder: 'predictive_work_order',
} as const;
export type AiSuggestionType = (typeof AiSuggestionType)[keyof typeof AiSuggestionType];

export interface AiSuggestion extends TenantScoped {
  id: string;
  suggestionType: AiSuggestionType;
  sourceModelKey: string;
  sourcePromptId?: string;
  confidence: number;
  payload: JsonObject;
  status: AiSuggestionStatus;
  explanation: string;
  rollbackPolicy?: string;
  assetId?: string;
  workOrderId?: string;
  proposedAt: Date;
  expiresAt?: Date;
  decidedBy?: string;
  decidedAt?: Date;
  decisionReason?: string;
  /** Goes up by one with every stored change; a decision names the version the user saw. */
  version: number;
}

/** What a decision may change, and the version it was made on. */
export interface AiSuggestionChange {
  expectedVersion: number;
  updates: Partial<Pick<AiSuggestion, 'status' | 'workOrderId' | 'decidedBy' | 'decidedAt' | 'decisionReason'>>;
}

export interface AiSuggestionPolicy extends TenantScoped {
  id: string;
  suggestionType: AiSuggestionType;
  requiresApproval: boolean;
  minConfidenceForAuto: number;
  approverRoleType?: string;
  expiryMinutes: number;
  isActive: boolean;
}

export class AiSuggestionExpiredError extends Error {
  constructor(id: string) {
    super(`AI suggestion ${id} has expired and can no longer be decided`);
    this.name = 'AiSuggestionExpiredError';
  }
}

export class AiSuggestionAlreadyDecidedError extends Error {
  constructor(id: string, status: AiSuggestionStatus) {
    super(`AI suggestion ${id} is already in terminal state: ${status}`);
    this.name = 'AiSuggestionAlreadyDecidedError';
  }
}

export const AI_SUGGESTION_REPOSITORY = 'AI_SUGGESTION_REPOSITORY';
export const AI_SUGGESTION_POLICY_REPOSITORY = 'AI_SUGGESTION_POLICY_REPOSITORY';

export interface AiSuggestionRepository {
  save(suggestion: AiSuggestion): Promise<AiSuggestion>;
  findById(tenantId: string, id: string): Promise<AiSuggestion | null>;
  findByTenant(
    tenantId: string,
    filters?: { status?: AiSuggestionStatus; assetId?: string; type?: AiSuggestionType },
  ): Promise<AiSuggestion[]>;
  /** Throws VersionConflictError, changing nothing, when the stored version is not the expected one. */
  update(tenantId: string, id: string, change: AiSuggestionChange): Promise<AiSuggestion>;
  /** Puts a decided suggestion back to proposed and clears the decision. Checks the version as `update` does. */
  reopen(tenantId: string, id: string, expectedVersion: number): Promise<AiSuggestion>;
  expireStale(tenantId: string, now: Date): Promise<number>;
}

export interface AiSuggestionPolicyRepository {
  findByType(tenantId: string, suggestionType: AiSuggestionType): Promise<AiSuggestionPolicy | null>;
  findAll(tenantId: string): Promise<AiSuggestionPolicy[]>;
  save(policy: AiSuggestionPolicy): Promise<AiSuggestionPolicy>;
}
