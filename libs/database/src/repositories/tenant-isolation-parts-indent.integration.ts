import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { PartsIndent, PartsIndentStatus } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmPartsIndentRepository } from './typeorm-parts-indent.repository';
import { PartsIndentEntity } from '../entities/parts-indent.entity';

describe('Tenant Isolation Integration (Parts indents)', () => {
  // tenantId, id and workOrderId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const QUANTITY_REQUESTED = 2;

  let indentRepo: TypeOrmPartsIndentRepository;
  let pendingIndentOfB: PartsIndent;

  function pendingIndentFor(tenantId: string): PartsIndent {
    return {
      id: uuidv4(),
      tenantId,
      workOrderId: uuidv4(),
      requestedBy: 'technician-1',
      requestedAt: new Date('2026-12-19T09:00:00Z'),
      status: PartsIndentStatus.Pending,
      items: [{ id: uuidv4(), partId: uuidv4(), quantityRequested: QUANTITY_REQUESTED }],
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    indentRepo = new TypeOrmPartsIndentRepository(AppDataSource.getRepository(PartsIndentEntity));

    await indentRepo.save(pendingIndentFor(TENANT_A));
    pendingIndentOfB = await indentRepo.save(pendingIndentFor(TENANT_B));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(PartsIndentEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(PartsIndentEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#15 TC3 tenant A's pending indents never include tenant B's", async () => {
    const pendingForA = await indentRepo.findPendingByTenant(TENANT_A);
    const allForA = await indentRepo.findByTenant(TENANT_A);
    const indentOfBAsSeenByA = await indentRepo.findById(TENANT_A, pendingIndentOfB.id);

    expect(pendingForA).toHaveLength(1);
    expect(pendingForA[0].tenantId).toBe(TENANT_A);
    expect(pendingForA[0].items[0].quantityRequested).toBe(QUANTITY_REQUESTED);
    expect(allForA).toHaveLength(1);
    expect(allForA[0].tenantId).toBe(TENANT_A);
    expect(indentOfBAsSeenByA).toBeNull();
  });
});
