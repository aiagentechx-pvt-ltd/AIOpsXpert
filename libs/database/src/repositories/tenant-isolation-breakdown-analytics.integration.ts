import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { EntityTarget, Logger, ObjectLiteral } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import {
  AssetType,
  BreakdownFactQuery,
  NamedOption,
  SiteScope,
  SiteType,
  UserRole,
  WorkOrderPriority,
  WorkOrderStatus,
  WorkOrderType,
} from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { AssetCategoryEntity, AssetEntity } from '../entities/asset.entity';
import { BreakdownReasonEntity } from '../entities/breakdown-reason.entity';
import { SiteEntity } from '../entities/site.entity';
import { WoTaskAssignmentEntity, WoTaskEntity } from '../entities/task.entity';
import { WorkOrderAssetEntity, WorkOrderEntity } from '../entities/work-order.entity';
import { UserEntity } from '../entities/workforce.entity';
import { TypeOrmBreakdownAnalyticsRepository } from './typeorm-breakdown-analytics.repository';

const MARCH: BreakdownFactQuery = {
  reportedFrom: new Date('2026-03-01T00:00:00Z'),
  reportedTo: new Date('2026-04-01T00:00:00Z'),
  siteScope: { kind: 'all' },
};
/** Goes into the column as text, exactly as it is stored: a UTC time without a zone. */
const storedAs = (utcTime: string) => () => `'${utcTime}'`;
const namesOf = (options: NamedOption[]) => options.map((option) => option.name);
const NO_OPTIONS = { sites: [], assets: [], assetCategories: [], breakdownReasons: [], technicians: [] };

describe('Tenant Isolation Integration (Breakdown analytics)', () => {
  const tenantIds: string[] = [];

  /** Every test has a tenant of its own, so no test sees the rows of another. */
  function newTenant(): string {
    const tenantId = uuidv4();
    tenantIds.push(tenantId);
    return tenantId;
  }

  /** Stores a row with only the columns a test cares about and returns its id. */
  async function insert<Entity extends ObjectLiteral>(
    entity: EntityTarget<Entity>,
    row: QueryDeepPartialEntity<Entity>,
  ): Promise<string> {
    const id = uuidv4();
    await AppDataSource.createQueryBuilder()
      .insert()
      .into(entity)
      .values({ version: 1, ...row, id })
      .execute();
    return id;
  }

  const insertSite = (tenantId: string, name: string, changes: QueryDeepPartialEntity<SiteEntity> = {}) =>
    insert(SiteEntity, { tenantId, name, address: 'x', latitude: 0, longitude: 0, siteType: SiteType.Factory, ...changes });

  const insertCategory = (tenantId: string, name: string, changes: QueryDeepPartialEntity<AssetCategoryEntity> = {}) =>
    insert(AssetCategoryEntity, { tenantId, name, industryType: 'pharma', ...changes });

  const insertAsset = (tenantId: string, name: string, changes: QueryDeepPartialEntity<AssetEntity>) =>
    insert(AssetEntity, {
      tenantId,
      name,
      serialNumber: uuidv4(),
      assetType: AssetType.Machine,
      mobility: 'fixed',
      deployment: 'indoor',
      ...changes,
    });

  const insertUser = (tenantId: string, name: string, changes: QueryDeepPartialEntity<UserEntity> = {}) =>
    insert(UserEntity, { tenantId, name, role: UserRole.Mechanic, skillLevel: 1, ...changes });

  const insertReason = (tenantId: string, name: string, changes: QueryDeepPartialEntity<BreakdownReasonEntity> = {}) =>
    insert(BreakdownReasonEntity, { tenantId, name, ...changes });

  const insertBreakdown = (tenantId: string, changes: QueryDeepPartialEntity<WorkOrderEntity> = {}) =>
    insert(WorkOrderEntity, {
      tenantId,
      siteId: 'site-1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      status: WorkOrderStatus.Created,
      createdAt: storedAs('2026-03-10 08:00:00'),
      ...changes,
    });

  const linkAsset = (
    tenantId: string,
    link: { workOrderId: string; assetId: string } & QueryDeepPartialEntity<WorkOrderAssetEntity>,
  ) => insert(WorkOrderAssetEntity, { tenantId, ...link });

  const insertTask = (tenantId: string, workOrderId: string, changes: QueryDeepPartialEntity<WoTaskEntity> = {}) =>
    insert(WoTaskEntity, {
      tenantId,
      workOrderId,
      taskTemplateId: 'template-1',
      name: 'Repair',
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 30,
      ...changes,
    });

  const assign = (
    tenantId: string,
    assignment: { woTaskId: string; userId: string } & QueryDeepPartialEntity<WoTaskAssignmentEntity>,
  ) =>
    insert(WoTaskAssignmentEntity, {
      tenantId,
      role: UserRole.Mechanic,
      assignedAt: new Date('2026-03-10T08:05:00Z'),
      ...assignment,
    });

  const DELETED = { isDeleted: true };
  /** What TypeORM's own soft delete adds: it hides such a row from every query that does not ask for it. */
  const DELETED_WITH_DATE = { ...DELETED, deletedAt: new Date('2026-03-20T00:00:00Z') };

  const repositoryUnderTest = () => new TypeOrmBreakdownAnalyticsRepository(AppDataSource.getRepository(WorkOrderEntity));

  const factIds = async (tenantId: string, changes: Partial<BreakdownFactQuery> = {}) => {
    const facts = await repositoryUnderTest().listBreakdownFacts(tenantId, { ...MARCH, ...changes });
    return facts.map((fact) => fact.workOrderId).sort();
  };

  /** Runs the work and returns the statements it sent to the database. */
  async function queriesOf(work: () => Promise<unknown>): Promise<string[]> {
    const queries: string[] = [];
    const previousLogger = AppDataSource.logger;
    const ignore = () => undefined;
    const queryRecorder: Logger = {
      logQuery: (query) => queries.push(query),
      logQueryError: ignore,
      logQuerySlow: ignore,
      logSchemaBuild: ignore,
      logMigration: ignore,
      log: ignore,
    };
    AppDataSource.logger = queryRecorder;
    try {
      await work();
    } finally {
      AppDataSource.logger = previousLogger;
    }
    return queries;
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  });

  afterEach(async () => {
    const entities = [
      WoTaskAssignmentEntity,
      WoTaskEntity,
      WorkOrderAssetEntity,
      WorkOrderEntity,
      AssetEntity,
      AssetCategoryEntity,
      SiteEntity,
      BreakdownReasonEntity,
      UserEntity,
    ];
    for (const tenantId of tenantIds.splice(0)) {
      for (const entity of entities) await AppDataSource.getRepository<ObjectLiteral>(entity).delete({ tenantId });
    }
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) await AppDataSource.destroy();
  });

  it("#101 TC1 tenant A never sees tenant B's breakdowns, asset links or assignments", async () => {
    const [tenantA, tenantB] = [newTenant(), newTenant()];
    const assetA = await insertAsset(tenantA, 'Asset A', { siteId: 'site-1', categoryId: 'pumps' });
    const breakdownA = await insertBreakdown(tenantA);
    await linkAsset(tenantA, { workOrderId: breakdownA, assetId: assetA });
    const taskA = await insertTask(tenantA, breakdownA);
    await assign(tenantA, { woTaskId: taskA, userId: 'user-a' });
    // Tenant B's rows point at tenant A's ids, so only the tenant filter on each table can keep them apart.
    const breakdownB = await insertBreakdown(tenantB);
    await linkAsset(tenantB, { workOrderId: breakdownB, assetId: assetA });
    await linkAsset(tenantB, { workOrderId: breakdownA, assetId: assetA });
    await assign(tenantB, { woTaskId: taskA, userId: 'user-b' });
    const taskOfBOnA = await insertTask(tenantB, breakdownA);
    await assign(tenantA, { woTaskId: taskOfBOnA, userId: 'on-a-task-of-b' });

    const factsOfA = await repositoryUnderTest().listBreakdownFacts(tenantA, MARCH);
    const factsOfB = await repositoryUnderTest().listBreakdownFacts(tenantB, MARCH);

    expect(factsOfA).toMatchObject([
      {
        workOrderId: breakdownA,
        assets: [{ assetId: assetA, assetCategoryId: 'pumps' }],
        assignments: [{ userId: 'user-a' }],
      },
    ]);
    expect(factsOfB).toMatchObject([{ workOrderId: breakdownB, assets: [], assignments: [] }]);
  });

  it("#101 TC1 tenant A never sees tenant B's filter options", async () => {
    const [tenantA, tenantB] = [newTenant(), newTenant()];
    const siteA = await insertSite(tenantA, 'Site A');
    const categoryA = await insertCategory(tenantA, 'Category A');
    const assetA = await insertAsset(tenantA, 'Asset A', { siteId: siteA, categoryId: categoryA });
    const reasonA = await insertReason(tenantA, 'Reason A');
    const userA = await insertUser(tenantA, 'User A');
    const breakdownA = await insertBreakdown(tenantA, { siteId: siteA });
    const taskA = await insertTask(tenantA, breakdownA);
    await assign(tenantA, { woTaskId: taskA, userId: userA });
    await insertSite(tenantB, 'Site B');
    await insertReason(tenantB, 'Reason B');
    // Tenant B's rows point at tenant A's ids, so only the tenant filter on each table can keep them apart.
    await insertAsset(tenantB, 'Asset B', { siteId: siteA, categoryId: categoryA });
    const taskB = await insertTask(tenantB, await insertBreakdown(tenantB, { siteId: siteA }));
    await assign(tenantB, { woTaskId: taskB, userId: userA });
    const taskOfAOnB = await insertTask(tenantA, await insertBreakdown(tenantB, { siteId: siteA }));
    await assign(tenantA, { woTaskId: taskOfAOnB, userId: await insertUser(tenantA, 'On a breakdown of tenant B') });
    // These rows of tenant A are reached only through a row of tenant B, so tenant A must not see them either.
    const unusedCategoryA = await insertCategory(tenantA, 'Used by tenant B only');
    await insertAsset(tenantB, 'Second asset B', { siteId: siteA, categoryId: unusedCategoryA });
    await assign(tenantB, { woTaskId: taskA, userId: await insertUser(tenantA, 'Assigned by tenant B') });
    const taskOfBOnA = await insertTask(tenantB, breakdownA);
    await assign(tenantA, { woTaskId: taskOfBOnA, userId: await insertUser(tenantA, 'On a task of tenant B') });

    const optionsOfA = await repositoryUnderTest().listBreakdownFilterOptions(tenantA, { kind: 'all' });
    const optionsOfB = await repositoryUnderTest().listBreakdownFilterOptions(tenantB, { kind: 'all' });

    expect(optionsOfA).toEqual({
      sites: [{ id: siteA, name: 'Site A' }],
      assets: [{ id: assetA, name: 'Asset A' }],
      assetCategories: [{ id: categoryA, name: 'Category A' }],
      breakdownReasons: [{ id: reasonA, name: 'Reason A' }],
      technicians: [{ id: userA, name: 'User A' }],
    });
    expect(optionsOfB).toMatchObject({
      sites: [{ name: 'Site B' }],
      assets: [{ name: 'Asset B' }, { name: 'Second asset B' }],
      assetCategories: [],
      breakdownReasons: [{ name: 'Reason B' }],
      technicians: [],
    });
  });

  it("#101 TC2 breakdowns and options are limited to the user's sites", async () => {
    const tenantId = newTenant();
    const breakdownIds: string[] = [];
    const siteIds: string[] = [];
    for (const name of ['One', 'Two', 'Three']) {
      const siteId = await insertSite(tenantId, name);
      const categoryId = await insertCategory(tenantId, name);
      await insertAsset(tenantId, name, { siteId, categoryId });
      const breakdownId = await insertBreakdown(tenantId, { siteId });
      await assign(tenantId, { woTaskId: await insertTask(tenantId, breakdownId), userId: await insertUser(tenantId, name) });
      siteIds.push(siteId);
      breakdownIds.push(breakdownId);
    }
    await insertReason(tenantId, 'Any site');
    const firstSite: SiteScope = { kind: 'only', siteIds: [siteIds[0]] };
    const firstTwoSites: SiteScope = { kind: 'only', siteIds: siteIds.slice(0, 2) };

    expect(await factIds(tenantId, { siteScope: firstSite })).toEqual([breakdownIds[0]]);
    expect(await factIds(tenantId, { siteScope: firstTwoSites })).toEqual(breakdownIds.slice(0, 2).sort());
    expect(await factIds(tenantId)).toEqual([...breakdownIds].sort());
    expect(await repositoryUnderTest().listBreakdownFilterOptions(tenantId, firstSite)).toMatchObject({
      sites: [{ name: 'One' }],
      assets: [{ name: 'One' }],
      assetCategories: [{ name: 'One' }],
      breakdownReasons: [{ name: 'Any site' }],
      technicians: [{ name: 'One' }],
    });
  });

  it('#101 TC2 a scope without sites returns nothing and asks the database nothing', async () => {
    const tenantId = newTenant();
    await insertBreakdown(tenantId, { siteId: await insertSite(tenantId, 'One') });
    await insertReason(tenantId, 'Any site');
    const noSites: SiteScope = { kind: 'only', siteIds: [] };

    const queries = await queriesOf(async () => {
      expect(await factIds(tenantId, { siteScope: noSites })).toEqual([]);
      expect(await repositoryUnderTest().listBreakdownFilterOptions(tenantId, noSites)).toEqual(NO_OPTIONS);
    });

    expect(queries).toEqual([]);
  });

  it('#101 TC3 reported time is read as UTC whatever the database session zone', async () => {
    const tenantId = newTenant();
    await insertBreakdown(tenantId, { createdAt: storedAs('2026-03-10 18:29:59') });
    const inRange = await insertBreakdown(tenantId, { createdAt: storedAs('2026-03-10 18:30:00') });
    await insertBreakdown(tenantId, { createdAt: storedAs('2026-03-11 18:30:00') });
    const oneDay = {
      ...MARCH,
      reportedFrom: new Date('2026-03-10T18:30:00Z'),
      reportedTo: new Date('2026-03-11T18:30:00Z'),
    };
    const connection = AppDataSource.createQueryRunner();
    // The driver reads a time without a zone in the zone of the Node process, so both zones are moved away from UTC.
    const processZone = process.env.TZ;
    process.env.TZ = 'Asia/Kolkata';
    try {
      await connection.query("SET TIME ZONE 'Asia/Kolkata'");
      const repository = new TypeOrmBreakdownAnalyticsRepository(connection.manager.getRepository(WorkOrderEntity));
      const facts = await repository.listBreakdownFacts(tenantId, oneDay);

      expect(facts.map((fact) => [fact.workOrderId, fact.reportedAt.toISOString()])).toEqual([
        [inRange, '2026-03-10T18:30:00.000Z'],
      ]);
    } finally {
      if (processZone === undefined) delete process.env.TZ;
      else process.env.TZ = processZone;
      await connection.query('RESET TIME ZONE');
      await connection.release();
    }
  });

  it('#101 TC4 only live breakdown work orders are loaded', async () => {
    const tenantId = newTenant();
    const siteId = await insertSite(tenantId, 'One');
    const live = await insertBreakdown(tenantId, { siteId });
    const removed = await insertBreakdown(tenantId, { siteId, ...DELETED });
    const maintenance = await insertBreakdown(tenantId, { siteId, type: WorkOrderType.Maintenance });
    for (const workOrderId of [removed, maintenance]) {
      await assign(tenantId, {
        woTaskId: await insertTask(tenantId, workOrderId),
        userId: await insertUser(tenantId, 'Not on a live breakdown'),
      });
    }

    expect(await factIds(tenantId)).toEqual([live]);
    expect((await repositoryUnderTest().listBreakdownFilterOptions(tenantId, { kind: 'all' })).technicians).toEqual([]);
  });

  it('#101 TC5 a fact carries all its assets and assignments', async () => {
    const tenantId = newTenant();
    const siteId = await insertSite(tenantId, 'One');
    const reasonId = await insertReason(tenantId, 'Belt snapped');
    const breakdownId = await insertBreakdown(tenantId, {
      siteId,
      status: WorkOrderStatus.Completed,
      startedAt: new Date('2026-03-10T08:10:00Z'),
      completedAt: new Date('2026-03-10T09:10:00Z'),
      breakdownReasonId: reasonId,
    });
    const pump = await insertAsset(tenantId, 'Pump', { siteId, categoryId: 'pumps' });
    const deletedFan = await insertAsset(tenantId, 'Fan', { siteId, categoryId: 'fans', ...DELETED_WITH_DATE });
    await linkAsset(tenantId, { workOrderId: breakdownId, assetId: pump });
    await linkAsset(tenantId, { workOrderId: breakdownId, assetId: deletedFan });
    const unlinkedAsset = await insertAsset(tenantId, 'Unlinked', { siteId, categoryId: 'x' });
    await linkAsset(tenantId, { workOrderId: breakdownId, assetId: unlinkedAsset, ...DELETED });
    const firstTask = await insertTask(tenantId, breakdownId);
    const secondTask = await insertTask(tenantId, breakdownId);
    await assign(tenantId, { woTaskId: firstTask, userId: 'user-1', assignedAt: new Date('2026-03-10T08:01:00Z') });
    await assign(tenantId, { woTaskId: firstTask, userId: 'user-2', assignedAt: new Date('2026-03-10T08:02:00Z') });
    await assign(tenantId, { woTaskId: secondTask, userId: 'user-1', assignedAt: new Date('2026-03-10T08:03:00Z') });
    await assign(tenantId, { woTaskId: secondTask, userId: 'user-3', ...DELETED });
    await assign(tenantId, { woTaskId: await insertTask(tenantId, breakdownId, DELETED), userId: 'user-4' });

    const [fact] = await repositoryUnderTest().listBreakdownFacts(tenantId, MARCH);

    expect({ ...fact, assets: new Set(fact.assets), assignments: new Set(fact.assignments) }).toEqual({
      workOrderId: breakdownId,
      siteId,
      priority: WorkOrderPriority.High,
      status: WorkOrderStatus.Completed,
      reportedAt: new Date('2026-03-10T08:00:00Z'),
      startedAt: new Date('2026-03-10T08:10:00Z'),
      resolvedAt: new Date('2026-03-10T09:10:00Z'),
      breakdownReasonId: reasonId,
      assets: new Set([
        { assetId: pump, assetCategoryId: 'pumps' },
        { assetId: deletedFan, assetCategoryId: 'fans' },
      ]),
      assignments: new Set([
        { userId: 'user-1', assignedAt: new Date('2026-03-10T08:01:00Z') },
        { userId: 'user-2', assignedAt: new Date('2026-03-10T08:02:00Z') },
        { userId: 'user-1', assignedAt: new Date('2026-03-10T08:03:00Z') },
      ]),
    });
  });

  it('#101 TC5 what has not happened yet is undefined, not null', async () => {
    const tenantId = newTenant();
    await insertBreakdown(tenantId);

    const [fact] = await repositoryUnderTest().listBreakdownFacts(tenantId, MARCH);

    expect([fact.startedAt, fact.resolvedAt, fact.breakdownReasonId]).toEqual([undefined, undefined, undefined]);
    expect([fact.assets, fact.assignments]).toEqual([[], []]);
  });

  it('#101 TC6 many breakdowns take three queries, and each keeps its own assignment', async () => {
    const BREAKDOWN_COUNT = 200;
    const tenantId = newTenant();
    const assetId = await insertAsset(tenantId, 'Pump', { siteId: 'site-1', categoryId: 'pumps' });
    const technicianOf = new Map<string, string>();
    for (let count = 0; count < BREAKDOWN_COUNT; count += 1) {
      const breakdownId = await insertBreakdown(tenantId);
      await linkAsset(tenantId, { workOrderId: breakdownId, assetId });
      await assign(tenantId, { woTaskId: await insertTask(tenantId, breakdownId), userId: `user-${count}` });
      technicianOf.set(breakdownId, `user-${count}`);
    }

    const queries = await queriesOf(async () => {
      const facts = await repositoryUnderTest().listBreakdownFacts(tenantId, MARCH);
      expect(facts).toHaveLength(BREAKDOWN_COUNT);
      for (const fact of facts) {
        expect(fact.assets).toHaveLength(1);
        expect(fact.assignments).toMatchObject([{ userId: technicianOf.get(fact.workOrderId) }]);
      }
    });

    expect(queries).toHaveLength(3);
  });

  it('#101 filter options are ordered by name, each listed once', async () => {
    const tenantId = newTenant();
    const siteId = await insertSite(tenantId, 'Pune');
    await insertSite(tenantId, 'Chennai');
    const pumps = await insertCategory(tenantId, 'Pumps');
    const fans = await insertCategory(tenantId, 'Fans');
    await insertAsset(tenantId, 'Pump 1', { siteId, categoryId: pumps });
    await insertAsset(tenantId, 'Pump 2', { siteId, categoryId: pumps });
    await insertAsset(tenantId, 'Fan 1', { siteId, categoryId: fans });
    await insertReason(tenantId, 'Motor failure');
    await insertReason(tenantId, 'Belt snapped', { isActive: false });
    const taskId = await insertTask(tenantId, await insertBreakdown(tenantId, { siteId }));
    const ravi = await insertUser(tenantId, 'Ravi');
    await assign(tenantId, { woTaskId: taskId, userId: ravi });
    await assign(tenantId, { woTaskId: taskId, userId: ravi });
    await assign(tenantId, { woTaskId: taskId, userId: await insertUser(tenantId, 'Asha') });

    const options = await repositoryUnderTest().listBreakdownFilterOptions(tenantId, { kind: 'all' });

    expect(namesOf(options.sites)).toEqual(['Chennai', 'Pune']);
    expect(namesOf(options.assets)).toEqual(['Fan 1', 'Pump 1', 'Pump 2']);
    expect(namesOf(options.assetCategories)).toEqual(['Fans', 'Pumps']);
    expect(namesOf(options.breakdownReasons)).toEqual(['Belt snapped', 'Motor failure']);
    expect(namesOf(options.technicians)).toEqual(['Asha', 'Ravi']);
  });

  it('#101 a deleted category or technician stays an option while something live refers to it', async () => {
    const tenantId = newTenant();
    const siteId = await insertSite(tenantId, 'Pune');
    const categoryId = await insertCategory(tenantId, 'Deleted category', DELETED_WITH_DATE);
    await insertAsset(tenantId, 'Pump', { siteId, categoryId });
    const taskId = await insertTask(tenantId, await insertBreakdown(tenantId, { siteId }));
    await assign(tenantId, { woTaskId: taskId, userId: await insertUser(tenantId, 'Left the company', DELETED_WITH_DATE) });

    const options = await repositoryUnderTest().listBreakdownFilterOptions(tenantId, { kind: 'all' });

    expect(namesOf(options.assetCategories)).toEqual(['Deleted category']);
    expect(namesOf(options.technicians)).toEqual(['Left the company']);
  });

  it('#101 deleted rows and what only they refer to are not filter options', async () => {
    const tenantId = newTenant();
    const siteId = await insertSite(tenantId, 'Closed', DELETED);
    const categoryId = await insertCategory(tenantId, 'Used by a deleted asset');
    await insertAsset(tenantId, 'Scrapped', { siteId, categoryId, ...DELETED });
    await insertReason(tenantId, 'Deleted', DELETED);
    const breakdownId = await insertBreakdown(tenantId, { siteId });
    const taskId = await insertTask(tenantId, breakdownId);
    await assign(tenantId, { woTaskId: taskId, userId: await insertUser(tenantId, 'Taken off the task'), ...DELETED });
    const deletedTask = await insertTask(tenantId, breakdownId, DELETED);
    await assign(tenantId, { woTaskId: deletedTask, userId: await insertUser(tenantId, 'On a deleted task') });
    const taskOfDeleted = await insertTask(tenantId, await insertBreakdown(tenantId, { siteId, ...DELETED }));
    await assign(tenantId, { woTaskId: taskOfDeleted, userId: await insertUser(tenantId, 'On a deleted breakdown') });
    const taskOfMaintenance = await insertTask(
      tenantId,
      await insertBreakdown(tenantId, { siteId, type: WorkOrderType.Maintenance }),
    );
    await assign(tenantId, { woTaskId: taskOfMaintenance, userId: await insertUser(tenantId, 'On maintenance only') });

    expect(await repositoryUnderTest().listBreakdownFilterOptions(tenantId, { kind: 'all' })).toEqual(NO_OPTIONS);
  });
});
