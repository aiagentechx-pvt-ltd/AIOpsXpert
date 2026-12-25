import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AiSuggestion, AiSuggestionPolicy, AiSuggestionType, EntityNotFoundError, VersionConflictError } from '@aiopsxpert/domain';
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
      version: 1,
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

  it('#123 TC1 a stale suggestion update is rejected', async () => {
    const seen = await suggestionRepo.save(proposedSuggestionFor(TENANT_B));

    const approved = await suggestionRepo.update(TENANT_B, seen.id, {
      expectedVersion: seen.version,
      updates: { status: 'approved', decidedBy: 'user-1' },
    });
    const staleRejection = suggestionRepo.update(TENANT_B, seen.id, {
      expectedVersion: seen.version,
      updates: { status: 'rejected', decidedBy: 'user-2' },
    });

    await expect(staleRejection).rejects.toThrow(new VersionConflictError('AiSuggestion', seen.id, 1, 2));
    expect(approved.version).toBe(2);
    expect(await suggestionRepo.findById(TENANT_B, seen.id)).toEqual(approved);
  });

  it('#123 TC2 an update with the current version succeeds', async () => {
    const seen = await suggestionRepo.save(proposedSuggestionFor(TENANT_B));

    const rejected = await suggestionRepo.update(TENANT_B, seen.id, {
      expectedVersion: seen.version,
      updates: { status: 'rejected', decidedBy: 'user-1', decisionReason: 'Already planned' },
    });

    expect(rejected).toEqual({
      ...seen,
      status: 'rejected',
      decidedBy: 'user-1',
      decisionReason: 'Already planned',
      version: 2,
    });
  });

  it('#123 a reopened suggestion is proposed again without its decision', async () => {
    const seen = await suggestionRepo.save(proposedSuggestionFor(TENANT_B));
    const approved = await suggestionRepo.update(TENANT_B, seen.id, {
      expectedVersion: seen.version,
      updates: { status: 'approved', decidedBy: 'user-1', decidedAt: new Date(), workOrderId: uuidv4() },
    });

    const reopened = await suggestionRepo.reopen(TENANT_B, seen.id, approved.version);

    expect(reopened).toEqual({ ...seen, version: 3 });
  });

  it('#123 a suggestion of another tenant cannot be updated', async () => {
    const update = suggestionRepo.update(TENANT_A, suggestionOfB.id, {
      expectedVersion: suggestionOfB.version,
      updates: { status: 'rejected' },
    });

    await expect(update).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(await suggestionRepo.findById(TENANT_B, suggestionOfB.id)).toEqual(suggestionOfB);
  });
});
