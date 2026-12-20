import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AiSuggestion, AiSuggestionPolicy, AiSuggestionType } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmAiSuggestionPolicyRepository, TypeOrmAiSuggestionRepository } from './ai-suggestion.repository';
import { AiSuggestionEntity, AiSuggestionPolicyEntity } from '../entities/ai-suggestion.entity';

describe('Tenant Isolation Integration (AI suggestions and policies)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const SUGGESTION_TYPE = AiSuggestionType.ReschedulePm;

  let suggestionRepo: TypeOrmAiSuggestionRepository;
  let policyRepo: TypeOrmAiSuggestionPolicyRepository;
  let suggestionOfB: AiSuggestion;

  function proposedSuggestionFor(tenantId: string): AiSuggestion {
    return {
      id: uuidv4(),
      tenantId,
      suggestionType: SUGGESTION_TYPE,
      sourceModelKey: 'pm-scheduler',
      confidence: 0.8,
      payload: { reason: 'runtime hours' },
      status: 'proposed',
      explanation: 'Runtime hours are ahead of the PM interval.',
      proposedAt: new Date('2026-12-20T08:00:00Z'),
    };
  }

  function policyFor(tenantId: string): AiSuggestionPolicy {
    return {
      id: uuidv4(),
      tenantId,
      suggestionType: SUGGESTION_TYPE,
      requiresApproval: true,
      minConfidenceForAuto: 1,
      expiryMinutes: 1440,
      isActive: true,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    suggestionRepo = new TypeOrmAiSuggestionRepository(AppDataSource.getRepository(AiSuggestionEntity));
    policyRepo = new TypeOrmAiSuggestionPolicyRepository(AppDataSource.getRepository(AiSuggestionPolicyEntity));

    await suggestionRepo.save(proposedSuggestionFor(TENANT_A));
    suggestionOfB = await suggestionRepo.save(proposedSuggestionFor(TENANT_B));
    await policyRepo.save(policyFor(TENANT_A));
    await policyRepo.save(policyFor(TENANT_B));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(AiSuggestionEntity).delete({ tenantId });
      await AppDataSource.getRepository(AiSuggestionPolicyEntity).delete({ tenantId });
    }

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it('#21 TC4 suggestions and policies are never visible across tenants', async () => {
    const suggestionsForA = await suggestionRepo.findByTenant(TENANT_A, {});
    const suggestionOfBAsSeenByA = await suggestionRepo.findById(TENANT_A, suggestionOfB.id);
    // Asked both ways: one fixed row order cannot satisfy both without the tenant filter.
    const policyForA = await policyRepo.findByType(TENANT_A, SUGGESTION_TYPE);
    const policyForB = await policyRepo.findByType(TENANT_B, SUGGESTION_TYPE);

    expect(suggestionsForA).toHaveLength(1);
    expect(suggestionsForA[0].tenantId).toBe(TENANT_A);
    expect(suggestionOfBAsSeenByA).toBeNull();
    expect(policyForA?.tenantId).toBe(TENANT_A);
    expect(policyForB?.tenantId).toBe(TENANT_B);
  });
});
