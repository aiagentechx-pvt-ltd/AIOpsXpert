import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
// Only the integration tests here may import these libraries: libs/database itself depends on libs/domain alone.
// They check the stored hashes with the functions that own them.
import { verifyRegulatedChain } from '@aiopsxpert/audit';
import { computeBlobSha256 } from '@aiopsxpert/evidence';
import { AppDataSource } from '../data-source';
import { TypeOrmBatchRepository } from './typeorm-batch.repository';
import { TypeOrmEvidenceRecordRepository } from './typeorm-evidence-record.repository';
import { TypeOrmLineClearanceRepository } from './typeorm-line-clearance.repository';
import {
  TypeOrmProcessWorkflowDefinitionRepository,
  TypeOrmProcessWorkflowDefinitionVersionRepository,
  TypeOrmProcessWorkflowInstanceRepository,
} from './typeorm-process-workflow.repository';
import { TypeOrmRegulatedAuditLedgerRepository } from './typeorm-regulated-audit-ledger.repository';
import { BatchAssetLinkEntity } from '../entities/batch-asset-link.entity';
import { BatchEntity } from '../entities/batch.entity';
import { EvidenceRecordEntity } from '../entities/evidence-record.entity';
import { LineClearanceRecordEntity } from '../entities/line-clearance-record.entity';
import { ProcessWorkflowInstanceEntity } from '../entities/process-workflow-instance.entity';
import { RegulatedAuditLedgerEntity } from '../entities/regulated-audit-ledger.entity';
import { WorkflowDefinitionVersionEntity } from '../entities/workflow-definition-version.entity';
import { WorkflowDefinitionEntity } from '../entities/workflow-definition.entity';

interface TenantRows {
  definitionId: string;
  versionId: string;
  batchId: string;
  instanceId: string;
  clearanceId: string;
  evidenceId: string;
}

interface LedgerEntryInput {
  tenantId: string;
  aggregateId: string;
  sequence: number;
  prevHash?: string;
}

describe('Tenant Isolation Integration (Line clearance and regulated ledger)', () => {
  // tenantId and every id are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants use the same asset, code, key and ledger aggregate, so only the tenant filter can keep B's rows out.
  const SHARED_ASSET_ID = uuidv4();
  const SHARED_AGGREGATE_ID = uuidv4();
  const SHARED_CODE = 'LC-TEST';
  const SHARED_IDEMPOTENCY_KEY = 'upload-1';
  const AGGREGATE_TYPE = 'ProcessWorkflowInstance';
  const OPERATOR_ID = 'operator-1';
  const RECORDED_AT = new Date('2026-12-21T06:00:00Z');

  let definitionRepo: TypeOrmProcessWorkflowDefinitionRepository;
  let versionRepo: TypeOrmProcessWorkflowDefinitionVersionRepository;
  let instanceRepo: TypeOrmProcessWorkflowInstanceRepository;
  let batchRepo: TypeOrmBatchRepository;
  let clearanceRepo: TypeOrmLineClearanceRepository;
  let evidenceRepo: TypeOrmEvidenceRecordRepository;
  let ledgerRepo: TypeOrmRegulatedAuditLedgerRepository;

  let rowsOfA: TenantRows;
  let rowsOfB: TenantRows;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    definitionRepo = new TypeOrmProcessWorkflowDefinitionRepository(AppDataSource.getRepository(WorkflowDefinitionEntity));
    versionRepo = new TypeOrmProcessWorkflowDefinitionVersionRepository(AppDataSource.getRepository(WorkflowDefinitionVersionEntity));
    instanceRepo = new TypeOrmProcessWorkflowInstanceRepository(AppDataSource.getRepository(ProcessWorkflowInstanceEntity));
    batchRepo = new TypeOrmBatchRepository(AppDataSource.getRepository(BatchEntity), AppDataSource.getRepository(BatchAssetLinkEntity));
    clearanceRepo = new TypeOrmLineClearanceRepository(AppDataSource.getRepository(LineClearanceRecordEntity));
    evidenceRepo = new TypeOrmEvidenceRecordRepository(AppDataSource.getRepository(EvidenceRecordEntity));
    ledgerRepo = new TypeOrmRegulatedAuditLedgerRepository(AppDataSource.getRepository(RegulatedAuditLedgerEntity));

    rowsOfA = await seedTenantRows(TENANT_A);
    rowsOfB = await seedTenantRows(TENANT_B);
  });

  // The database silently ignores deletes on the ledger, so its entries stay. Every run uses new tenant ids.
  afterAll(async () => {
    // Children first: the tables reference each other.
    const entitiesToClean = [
      LineClearanceRecordEntity,
      EvidenceRecordEntity,
      BatchAssetLinkEntity,
      BatchEntity,
      ProcessWorkflowInstanceEntity,
      WorkflowDefinitionVersionEntity,
      WorkflowDefinitionEntity,
    ];
    for (const entity of entitiesToClean) {
      await AppDataSource.getRepository(entity).delete({ tenantId: TENANT_A });
      await AppDataSource.getRepository(entity).delete({ tenantId: TENANT_B });
    }
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function seedTenantRows(tenantId: string): Promise<TenantRows> {
    const timestamps = { createdAt: RECORDED_AT, updatedAt: RECORDED_AT };
    const definition = await definitionRepo.save({
      id: uuidv4(),
      tenantId,
      code: SHARED_CODE,
      name: 'Line clearance',
      category: 'line_clearance',
      isActive: true,
      createdBy: OPERATOR_ID,
      ...timestamps,
    });
    const version = await versionRepo.save({
      id: uuidv4(),
      tenantId,
      definitionId: definition.id,
      versionNumber: 1,
      displayName: 'Line clearance v1',
      stages: [],
      frozenAt: RECORDED_AT,
      frozenBy: OPERATOR_ID,
      createdBy: OPERATOR_ID,
      createdAt: RECORDED_AT,
    });
    const batch = await batchRepo.save({
      id: uuidv4(),
      tenantId,
      batchNumber: 'BATCH-1',
      productCode: 'TABLET-1',
      status: 'in_clearance',
      createdBy: OPERATOR_ID,
      ...timestamps,
    });
    await batchRepo.linkAsset({
      id: uuidv4(),
      tenantId,
      batchId: batch.id,
      assetId: SHARED_ASSET_ID,
      linkedAt: RECORDED_AT,
      linkedBy: OPERATOR_ID,
    });
    const instance = await instanceRepo.save({
      id: uuidv4(),
      tenantId,
      definitionVersionId: version.id,
      assetId: SHARED_ASSET_ID,
      batchId: batch.id,
      status: 'in_progress',
      startedBy: OPERATOR_ID,
      startedAt: RECORDED_AT,
      stages: [],
      ...timestamps,
    });
    const clearance = await clearanceRepo.save({
      id: uuidv4(),
      tenantId,
      processWorkflowInstanceId: instance.id,
      batchId: batch.id,
      assetId: SHARED_ASSET_ID,
      status: 'in_progress',
      startedAt: RECORDED_AT,
      operatorUserId: OPERATOR_ID,
      ...timestamps,
    });
    const evidence = await evidenceRepo.save({
      id: uuidv4(),
      tenantId,
      instanceId: instance.id,
      stageDefinitionId: 'stage-1',
      blobKey: `tenants/${tenantId}/evidence/photo.jpg`,
      blobSha256: 'a'.repeat(64),
      mimeType: 'image/jpeg',
      sizeBytes: 1024,
      uploadedBy: OPERATOR_ID,
      uploadedAt: RECORDED_AT,
      idempotencyKey: SHARED_IDEMPOTENCY_KEY,
    });
    return {
      definitionId: definition.id,
      versionId: version.id,
      batchId: batch.id,
      instanceId: instance.id,
      clearanceId: clearance.id,
      evidenceId: evidence.id,
    };
  }

  // Only the hash chain test links its entries. The others leave out the previous hash.
  function appendLedgerEntry({ tenantId, aggregateId, sequence, prevHash }: LedgerEntryInput) {
    return ledgerRepo.append({
      tenantId,
      aggregateType: AGGREGATE_TYPE,
      aggregateId,
      sequence,
      eventType: 'ProcessWorkflowInstanceStarted',
      eventId: uuidv4(),
      actorId: OPERATOR_ID,
      actionDetail: { step: 'started' },
      prevHash: prevHash ?? null,
      trustedOccurredAt: RECORDED_AT,
    });
  }

  it('#29 TC3 a regulated ledger entry cannot be altered or removed', async () => {
    const ledgerTable = AppDataSource.getRepository(RegulatedAuditLedgerEntity);
    const aggregateId = uuidv4();
    const { id } = await appendLedgerEntry({ tenantId: TENANT_A, aggregateId, sequence: 1 });
    const original = await ledgerRepo.listByAggregate(TENANT_A, AGGREGATE_TYPE, aggregateId);
    expect(original.map((entry) => entry.id)).toEqual([id]);

    // Database rules turn an update or delete into nothing, without an error, so read the stored entry again.
    await ledgerTable.update({ id, tenantId: TENANT_A }, { actorId: 'someone-else' });
    expect(await ledgerRepo.listByAggregate(TENANT_A, AGGREGATE_TYPE, aggregateId)).toEqual(original);

    await ledgerTable.delete({ id, tenantId: TENANT_A });
    expect(await ledgerRepo.listByAggregate(TENANT_A, AGGREGATE_TYPE, aggregateId)).toEqual(original);
  });

  it('#30 TC2 the regulated ledger hash chain verifies after re-read', async () => {
    const aggregateId = uuidv4();
    const appendedFirst = await appendLedgerEntry({ tenantId: TENANT_A, aggregateId, sequence: 1 });
    await appendLedgerEntry({ tenantId: TENANT_A, aggregateId, sequence: 2, prevHash: appendedFirst.rowHash });

    const entries = await ledgerRepo.listByAggregate(TENANT_A, AGGREGATE_TYPE, aggregateId);

    expect(verifyRegulatedChain(entries)).toEqual({ valid: true, recordsChecked: 2 });
  });

  it('#30 TC3 an evidence record keeps its content hash through a round trip', async () => {
    const contentHash = computeBlobSha256(Buffer.from('photo of the cleared line'));
    const { id } = await evidenceRepo.save({
      id: uuidv4(),
      tenantId: TENANT_A,
      instanceId: rowsOfA.instanceId,
      stageDefinitionId: 'stage-2',
      blobKey: `tenants/${TENANT_A}/evidence/cleared-line.jpg`,
      blobSha256: contentHash,
      mimeType: 'image/jpeg',
      sizeBytes: 2048,
      uploadedBy: OPERATOR_ID,
      uploadedAt: RECORDED_AT,
      idempotencyKey: 'upload-2',
    });

    const stored = await evidenceRepo.findById(TENANT_A, id);

    expect(stored?.blobSha256).toBe(contentHash);
  });

  it("#29 TC4 tenant A's regulated ledger excludes tenant B", async () => {
    const entryOfA = await appendLedgerEntry({ tenantId: TENANT_A, aggregateId: SHARED_AGGREGATE_ID, sequence: 1 });
    // B's sequence is the higher one, so without the tenant filter it would be A's last entry.
    const entryOfB = await appendLedgerEntry({ tenantId: TENANT_B, aggregateId: SHARED_AGGREGATE_ID, sequence: 2 });

    const listedForA = await ledgerRepo.listByAggregate(TENANT_A, AGGREGATE_TYPE, SHARED_AGGREGATE_ID);
    const lastForA = await ledgerRepo.getLastRow(TENANT_A, AGGREGATE_TYPE, SHARED_AGGREGATE_ID);
    const listedForB = await ledgerRepo.listByAggregate(TENANT_B, AGGREGATE_TYPE, SHARED_AGGREGATE_ID);

    expect(listedForA.map((entry) => entry.id)).toEqual([entryOfA.id]);
    expect(lastForA?.id).toBe(entryOfA.id);
    expect(listedForB.map((entry) => entry.id)).toEqual([entryOfB.id]);
  });

  it("#29 TC4 tenant A's line clearances exclude tenant B", async () => {
    const listedForA = await clearanceRepo.listByTenant(TENANT_A);
    const ownById = await clearanceRepo.findById(TENANT_A, rowsOfA.clearanceId);
    const ownByInstance = await clearanceRepo.findByInstance(TENANT_A, rowsOfA.instanceId);

    expect(listedForA.map((clearance) => clearance.id)).toEqual([rowsOfA.clearanceId]);
    expect(ownById?.id).toBe(rowsOfA.clearanceId);
    expect(ownByInstance?.id).toBe(rowsOfA.clearanceId);
    expect(await clearanceRepo.findById(TENANT_A, rowsOfB.clearanceId)).toBeNull();
    expect(await clearanceRepo.findByInstance(TENANT_A, rowsOfB.instanceId)).toBeNull();
  });

  it("#29 TC4 tenant A's definitions exclude tenant B", async () => {
    const activeForA = await definitionRepo.listActive(TENANT_A);
    const byCodeForA = await definitionRepo.findByCode(TENANT_A, SHARED_CODE);
    const byCodeForB = await definitionRepo.findByCode(TENANT_B, SHARED_CODE);
    const activeVersionForA = await versionRepo.findActiveByDefinition(TENANT_A, rowsOfA.definitionId);

    expect(activeForA.map((definition) => definition.id)).toEqual([rowsOfA.definitionId]);
    expect(byCodeForA?.id).toBe(rowsOfA.definitionId);
    expect(byCodeForB?.id).toBe(rowsOfB.definitionId);
    expect(activeVersionForA?.id).toBe(rowsOfA.versionId);
    expect(await definitionRepo.findById(TENANT_A, rowsOfB.definitionId)).toBeNull();
    expect(await versionRepo.findById(TENANT_A, rowsOfB.versionId)).toBeNull();
    expect(await versionRepo.findActiveByDefinition(TENANT_A, rowsOfB.definitionId)).toBeNull();
    expect(await versionRepo.listByDefinition(TENANT_A, rowsOfB.definitionId)).toEqual([]);
  });

  it('#31 TC2 a changed definition version is a new row and the frozen one stays as it was', async () => {
    // Its own inactive definition, so the tenant tests see one active definition with one version, whatever order they run in.
    const definition = await definitionRepo.save({
      id: uuidv4(),
      tenantId: TENANT_A,
      code: 'LC-CHANGED',
      name: 'Changed line clearance',
      category: 'line_clearance',
      isActive: false,
      createdBy: OPERATOR_ID,
      createdAt: RECORDED_AT,
      updatedAt: RECORDED_AT,
    });
    const frozenVersion = {
      id: uuidv4(),
      tenantId: TENANT_A,
      definitionId: definition.id,
      versionNumber: 1,
      displayName: 'Line clearance v1',
      stages: [],
      frozenAt: RECORDED_AT,
      frozenBy: OPERATOR_ID,
      createdBy: OPERATOR_ID,
      createdAt: RECORDED_AT,
    };
    await versionRepo.save(frozenVersion);
    const frozenBefore = await versionRepo.findById(TENANT_A, frozenVersion.id);

    const changedVersion = await versionRepo.save({
      ...frozenVersion,
      id: uuidv4(),
      versionNumber: 2,
      displayName: 'Line clearance v2',
    });

    const versions = await versionRepo.listByDefinition(TENANT_A, definition.id);
    expect(versions.map((version) => version.id)).toEqual([frozenVersion.id, changedVersion.id]);
    expect(versions[0]).toEqual(frozenBefore);
    expect(versions[1].displayName).toBe('Line clearance v2');
  });

  it("#29 TC4 tenant A's instances and batch links exclude tenant B", async () => {
    const listedForA = await instanceRepo.listByTenant(TENANT_A);
    const onAssetForA = await instanceRepo.findByAsset(TENANT_A, SHARED_ASSET_ID);
    const linksForA = await batchRepo.findAssetLinks(TENANT_A, rowsOfA.batchId);

    expect(listedForA.map((instance) => instance.id)).toEqual([rowsOfA.instanceId]);
    expect(onAssetForA.map((instance) => instance.id)).toEqual([rowsOfA.instanceId]);
    expect(linksForA.map((link) => link.tenantId)).toEqual([TENANT_A]);
    expect(await instanceRepo.findById(TENANT_A, rowsOfB.instanceId)).toBeNull();
    expect(await instanceRepo.findByBatch(TENANT_A, rowsOfB.batchId)).toEqual([]);
    expect(await batchRepo.findAssetLinks(TENANT_A, rowsOfB.batchId)).toEqual([]);
  });

  it("#29 TC4 tenant A neither reads nor verifies tenant B's evidence", async () => {
    const byKeyForA = await evidenceRepo.findByIdempotencyKey(TENANT_A, SHARED_IDEMPOTENCY_KEY);
    const byKeyForB = await evidenceRepo.findByIdempotencyKey(TENANT_B, SHARED_IDEMPOTENCY_KEY);

    expect(byKeyForA?.id).toBe(rowsOfA.evidenceId);
    expect(byKeyForB?.id).toBe(rowsOfB.evidenceId);
    expect(await evidenceRepo.findById(TENANT_A, rowsOfB.evidenceId)).toBeNull();
    expect(await evidenceRepo.findByInstance(TENANT_A, rowsOfB.instanceId)).toEqual([]);

    await evidenceRepo.markVerified(TENANT_A, rowsOfA.evidenceId, RECORDED_AT);
    await evidenceRepo.markVerified(TENANT_A, rowsOfB.evidenceId, RECORDED_AT);
    const evidenceOfA = await evidenceRepo.findById(TENANT_A, rowsOfA.evidenceId);
    const evidenceOfB = await evidenceRepo.findById(TENANT_B, rowsOfB.evidenceId);
    expect(evidenceOfA?.verifiedAt).toEqual(RECORDED_AT);
    expect(evidenceOfB?.verifiedAt).toBeNull();
  });
});
