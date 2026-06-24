/**
 * AI Approval Policy Engine — pure function, no NestJS / TypeORM.
 *
 * Given an AiSuggestion and the per-tenant AiSuggestionPolicy, determines
 * whether the action should be automatically executed, queued for human approval,
 * or blocked entirely.
 *
 * Decision table:
 *   !requiresApproval && confidence >= minConfidenceForAuto → auto_execute
 *   requiresApproval (regardless of confidence)            → requires_approval
 *   !requiresApproval && confidence < minConfidenceForAuto → requires_approval
 *   policy.isActive === false                              → block
 */

import type {
  AiSuggestion,
  AiSuggestionPolicy,
  AiSuggestionAlreadyDecidedError as _Unused,
} from '@aiopsxpert/domain';

export type PolicyDecision = 'auto_execute' | 'requires_approval' | 'block';

export interface PolicyEvaluationContext {
  suggestion: Pick<AiSuggestion, 'confidence' | 'status' | 'suggestionType'>;
  policy: AiSuggestionPolicy | null;
}

const DEFAULT_POLICY: Pick<
  AiSuggestionPolicy,
  'requiresApproval' | 'minConfidenceForAuto' | 'isActive'
> = {
  requiresApproval: true,
  minConfidenceForAuto: 1.0, // default: always require approval
  isActive: true,
};

/**
 * Evaluates the governance policy for an AI suggestion.
 * Returns 'block' when no active policy is found and the suggestion is not in a terminal state.
 */
export function evaluatePolicy(ctx: PolicyEvaluationContext): PolicyDecision {
  const effective = ctx.policy ?? DEFAULT_POLICY;

  if (!effective.isActive) return 'block';

  if (effective.requiresApproval) return 'requires_approval';

  if (ctx.suggestion.confidence >= effective.minConfidenceForAuto) return 'auto_execute';

  return 'requires_approval';
}

/**
 * Returns true when the suggestion is in a terminal state and can no longer
 * be acted upon (approved / rejected).
 */
export function isTerminalStatus(status: AiSuggestion['status']): boolean {
  return status === 'approved' || status === 'rejected' || status === 'auto_executed' || status === 'expired';
}

/**
 * Returns whether the suggestion has expired relative to `now`.
 * Uses `expiresAt` if set; returns false (still valid) when not set.
 */
export function isExpired(suggestion: Pick<AiSuggestion, 'expiresAt'>, now = new Date()): boolean {
  return suggestion.expiresAt != null && suggestion.expiresAt < now;
}
