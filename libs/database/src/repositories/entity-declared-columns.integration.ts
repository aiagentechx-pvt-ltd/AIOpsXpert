import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AssetType, ProcedureCategory, TopologyNodeType } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmProcedureRepository } from './typeorm-procedure.repository';
import { TypeOrmTopologyNodeRepository } from './typeorm-topology-node.repository';
import { ProcedureEntity } from '../entities/procedure.entity';
import { ProcedureStepEntity } from '../entities/procedure-step.entity';
import { TopologyNodeEntity } from '../entities/topology-node.entity';
import { AssetEntity } from '../entities/asset.entity';

describe('Columns the code already uses stay readable once the entities declare them (#22)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT = uuidv4();
  const LINKED_CAPA_ID = uuidv4();
  const DEVIATION_OCCURRED_AT = new Date('2026-12-20T08:00:00Z');

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
  });

  afterAll(async () => {
    await AppDataSource.getRepository(AssetEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(TopologyNodeEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(ProcedureEntity).delete({ tenantId: TENANT });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#22 TC2 a procedure's deviation count survives a repository round trip", async () => {
    const procedure = await AppDataSource.getRepository(ProcedureEntity).save({
      tenantId: TENANT,
      title: 'Lock out the press before cleaning',
      description: 'Isolate power and air before opening the guard.',
      category: ProcedureCategory.Safety,
    });
    // Same deviation update as procedure.service.ts; linked_capa_ids is set here only so the
    // round trip covers it (no code path writes it yet).
    await AppDataSource.query(
      `UPDATE procedures SET deviation_count = deviation_count + 1, last_deviation_at = $1,
         linked_capa_ids = $2::jsonb WHERE id = $3 AND tenant_id = $4`,
      [DEVIATION_OCCURRED_AT, JSON.stringify([LINKED_CAPA_ID]), procedure.id, TENANT],
    );
    const procedureRepo = new TypeOrmProcedureRepository(
      AppDataSource.getRepository(ProcedureEntity),
      AppDataSource.getRepository(ProcedureStepEntity),
    );

    const found = await procedureRepo.findById(TENANT, procedure.id);

    expect(found?.deviationCount).toBe(1);
    expect(found?.lastDeviationAt?.toISOString()).toBe(DEVIATION_OCCURRED_AT.toISOString());
    expect(found?.linkedCapaIds).toEqual([LINKED_CAPA_ID]);
  });

  it('#22 TC2 an asset pinned to a topology node is still found under that node', async () => {
    const zoneId = uuidv4();
    await AppDataSource.getRepository(TopologyNodeEntity).save({
      id: zoneId,
      tenantId: TENANT,
      nodeType: TopologyNodeType.Zone,
      name: 'Press shop zone 1',
      code: `ZONE-${zoneId.slice(0, 8)}`,
      materializedPath: `/${zoneId}`,
    });
    const asset = await AppDataSource.getRepository(AssetEntity).save({
      tenantId: TENANT,
      name: 'Hydraulic press 3',
      categoryId: uuidv4(),
      assetType: AssetType.Machine,
      serialNumber: `SN-${uuidv4()}`,
      siteId: uuidv4(),
      mobility: 'fixed',
      deployment: 'production',
      topologyNodeId: zoneId,
    });
    const topologyRepo = new TypeOrmTopologyNodeRepository(AppDataSource.getRepository(TopologyNodeEntity));

    const containingNode = await topologyRepo.findContainingAsset(TENANT, asset.id);

    expect(containingNode?.id).toBe(zoneId);
  });
});
