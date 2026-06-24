import { evaluatePolicy, isTerminalStatus, isExpired, PolicyEvaluationContext } from './approval-policy.engine';
import { AiSuggestionType } from '@aiopsxpert/domain';

function makeCtx(overrides: Partial<PolicyEvaluationContext> = {}): PolicyEvaluationContext {
  return {
    suggestion: {
      confidence: 0.9,
      status: 'proposed',
      suggestionType: AiSuggestionType.PredictiveWorkOrder,
    },
    policy: {
      id: 'p1',
      tenantId: 't1',
      suggestionType: AiSuggestionType.PredictiveWorkOrder,
      requiresApproval: false,
      minConfidenceForAuto: 0.8,
      approverRoleType: 'approver',
      expiryMinutes: 60,
      isActive: true,
    },
    ...overrides,
  };
}

describe('evaluatePolicy', () => {
  describe('no policy (null)', () => {
    it('defaults to requires_approval when no policy provided', () => {
      const ctx = makeCtx({ policy: null });
      expect(evaluatePolicy(ctx)).toBe('requires_approval');
    });
  });

  describe('inactive policy', () => {
    it('returns block when policy is inactive', () => {
      const ctx = makeCtx({ policy: { ...makeCtx().policy!, isActive: false } });
      expect(evaluatePolicy(ctx)).toBe('block');
    });
  });

  describe('requiresApproval = true', () => {
    it('always returns requires_approval regardless of confidence', () => {
      const ctx = makeCtx({
        policy: { ...makeCtx().policy!, requiresApproval: true },
        suggestion: { ...makeCtx().suggestion, confidence: 1.0 },
      });
      expect(evaluatePolicy(ctx)).toBe('requires_approval');
    });
  });

  describe('requiresApproval = false (auto-execute path)', () => {
    it('auto_executes when confidence meets threshold', () => {
      const ctx = makeCtx({
        suggestion: { ...makeCtx().suggestion, confidence: 0.85 },
      });
      expect(evaluatePolicy(ctx)).toBe('auto_execute');
    });

    it('requires_approval when confidence is below threshold', () => {
      const ctx = makeCtx({
        suggestion: { ...makeCtx().suggestion, confidence: 0.6 },
      });
      expect(evaluatePolicy(ctx)).toBe('requires_approval');
    });

    it('auto_executes when confidence exactly equals threshold', () => {
      const ctx = makeCtx({
        suggestion: { ...makeCtx().suggestion, confidence: 0.8 },
      });
      expect(evaluatePolicy(ctx)).toBe('auto_execute');
    });
  });

  describe('hospital tenant scenario', () => {
    it('always requires approval for hospital with requiresApproval=true', () => {
      const hospitalCtx = makeCtx({
        policy: { ...makeCtx().policy!, requiresApproval: true, minConfidenceForAuto: 0.7 },
        suggestion: { ...makeCtx().suggestion, confidence: 0.99 },
      });
      expect(evaluatePolicy(hospitalCtx)).toBe('requires_approval');
    });
  });

  describe('manufacturing tenant scenario', () => {
    it('auto_executes high-confidence prediction for manufacturing tenant', () => {
      const mfgCtx = makeCtx({
        policy: { ...makeCtx().policy!, requiresApproval: false, minConfidenceForAuto: 0.7 },
        suggestion: { ...makeCtx().suggestion, confidence: 0.92 },
      });
      expect(evaluatePolicy(mfgCtx)).toBe('auto_execute');
    });

    it('requires approval for low-confidence even without approval requirement', () => {
      const mfgCtx = makeCtx({
        policy: { ...makeCtx().policy!, requiresApproval: false, minConfidenceForAuto: 0.7 },
        suggestion: { ...makeCtx().suggestion, confidence: 0.5 },
      });
      expect(evaluatePolicy(mfgCtx)).toBe('requires_approval');
    });
  });
});

describe('isTerminalStatus', () => {
  it.each(['approved', 'rejected', 'auto_executed', 'expired'] as const)(
    'returns true for terminal status %s',
    (status) => expect(isTerminalStatus(status)).toBe(true),
  );

  it.each(['proposed', 'pending_review'] as const)(
    'returns false for non-terminal status %s',
    (status) => expect(isTerminalStatus(status as any)).toBe(false),
  );
});

describe('isExpired', () => {
  it('returns false when expiresAt is null', () => {
    expect(isExpired({ expiresAt: undefined }, new Date())).toBe(false);
  });

  it('returns true when expiresAt is in the past', () => {
    const past = new Date(Date.now() - 1000);
    expect(isExpired({ expiresAt: past }, new Date())).toBe(true);
  });

  it('returns false when expiresAt is in the future', () => {
    const future = new Date(Date.now() + 60_000);
    expect(isExpired({ expiresAt: future }, new Date())).toBe(false);
  });
});
