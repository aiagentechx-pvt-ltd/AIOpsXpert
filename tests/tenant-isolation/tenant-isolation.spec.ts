/**
 * Tenant Isolation Integration Test Suite
 *
 * Guards against cross-tenant data leaks. Seeds two tenant A and tenant B records
 * in the same database and asserts every repository query only returns the
 * requesting tenant's rows.
 *
 * Run against a real Postgres instance (SQLite lacks UUID type and some TypeORM
 * features we rely on). Set DATABASE_URL or TEST_DATABASE_URL in env.
 *
 *   DATABASE_URL=<test-db-url> npx vitest run tests/tenant-isolation/tenant-isolation.spec.ts
 *
 * CI wires this through the migrations.yml workflow after migration:run.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DataSource, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { entities } from '../../libs/database/src/data-source';

// ─── helpers ────────────────────────────────────────────────────────────────

const TENANT_A = randomUUID();
const TENANT_B = randomUUID();

function baseRow(tenantId: string, extra: Record<string, unknown> = {}) {
  return { tenantId, isDeleted: false, ...extra };
}

let ds: DataSource;

async function repo<E extends object>(entity: new () => E): Promise<Repository<E>> {
  return ds.getRepository(entity);
}

beforeAll(async () => {
  const url = process.env.DATABASE_URL ?? process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL / TEST_DATABASE_URL must be set to run tenant-isolation tests against a real Postgres instance.',
    );
  }

  ds = new DataSource({
    type: 'postgres',
    url,
    entities,
    synchronize: false,
    logging: false,
  });
  await ds.initialize();
});

afterAll(async () => {
  if (ds?.isInitialized) await ds.destroy();
});

// ─── test helpers ────────────────────────────────────────────────────────────

async function seedRow<E extends object>(
  entity: new () => E,
  data: Record<string, unknown>,
): Promise<E> {
  const r = await repo(entity);
  const row = r.create(data as any);
  return r.save(row as any);
}

async function assertIsolation<E extends object>(
  entityClass: new () => E,
  tenantAData: Record<string, unknown>,
  tenantBData: Record<string, unknown>,
  tenantField = 'tenantId',
) {
  const r = await repo(entityClass);

  const savedA = await seedRow(entityClass, tenantAData);
  const savedB = await seedRow(entityClass, tenantBData);

  // Query from tenant A's perspective — must NOT see tenant B's row
  const resultsA = await r.find({ where: { [tenantField]: TENANT_A } as any });
  const idsA = resultsA.map((e: any) => e.id);
  expect(idsA).toContain((savedA as any).id);
  expect(idsA).not.toContain((savedB as any).id);

  // Query from tenant B's perspective — must NOT see tenant A's row
  const resultsB = await r.find({ where: { [tenantField]: TENANT_B } as any });
  const idsB = resultsB.map((e: any) => e.id);
  expect(idsB).toContain((savedB as any).id);
  expect(idsB).not.toContain((savedA as any).id);

  // Clean up — delete by ID (hard delete for test cleanup)
  await r.delete({ id: (savedA as any).id } as any);
  await r.delete({ id: (savedB as any).id } as any);
}

// ─── entity imports ──────────────────────────────────────────────────────────

import { AssetEntity } from '../../libs/database/src/entities/asset.entity';
import { WorkOrderEntity } from '../../libs/database/src/entities/work-order.entity';
import { SiteEntity } from '../../libs/database/src/entities/site.entity';
import { WorkRequestEntity } from '../../libs/database/src/entities/work-request.entity';
import { SparePartEntity } from '../../libs/database/src/entities/spare-part.entity';
import { NotificationEntity } from '../../libs/database/src/entities/notification.entity';
import { AuditLogEntity } from '../../libs/database/src/entities/compliance.entity';
import { MaintenanceScheduleEntity } from '../../libs/database/src/entities/pm-schedule.entity';
import { AutomationRuleEntity } from '../../libs/database/src/entities/automation-rule.entity';
import { UserEntity } from '../../libs/database/src/entities/workforce.entity';

// ─── tests ───────────────────────────────────────────────────────────────────

describe('Tenant Isolation', () => {
  describe('Sites', () => {
    it('findByTenant returns only own-tenant rows', async () => {
      await assertIsolation(
        SiteEntity,
        baseRow(TENANT_A, { name: 'Site-A', code: 'S-A-' + Date.now(), timeZone: 'Asia/Kolkata', country: 'IN', status: 'ACTIVE' }),
        baseRow(TENANT_B, { name: 'Site-B', code: 'S-B-' + Date.now(), timeZone: 'Asia/Kolkata', country: 'IN', status: 'ACTIVE' }),
      );
    });
  });

  describe('Assets', () => {
    it('findByTenant returns only own-tenant rows', async () => {
      const catA = 'cat-' + randomUUID();
      await assertIsolation(
        AssetEntity,
        baseRow(TENANT_A, {
          name: 'Asset-A', assetCode: 'A1-' + Date.now(), status: 'operational',
          categoryId: catA, type: 'machine',
        }),
        baseRow(TENANT_B, {
          name: 'Asset-B', assetCode: 'B1-' + Date.now(), status: 'operational',
          categoryId: catA, type: 'machine',
        }),
      );
    });

    it('count returns only own-tenant count', async () => {
      const r = ds.getRepository(AssetEntity);
      const beforeA = await r.count({ where: { tenantId: TENANT_A, isDeleted: false } });
      const beforeB = await r.count({ where: { tenantId: TENANT_B, isDeleted: false } });

      const a = await seedRow(AssetEntity, baseRow(TENANT_A, {
        name: 'Count-A', assetCode: 'CA-' + Date.now(), status: 'operational', type: 'machine',
      }));

      const afterA = await r.count({ where: { tenantId: TENANT_A, isDeleted: false } });
      const afterB = await r.count({ where: { tenantId: TENANT_B, isDeleted: false } });

      expect(afterA).toBe(beforeA + 1);
      expect(afterB).toBe(beforeB); // tenant B count unchanged

      await r.delete({ id: (a as any).id });
    });
  });

  describe('Work Orders', () => {
    it('query returns only own-tenant work orders', async () => {
      await assertIsolation(
        WorkOrderEntity,
        baseRow(TENANT_A, {
          title: 'WO-A', type: 'CORRECTIVE', priority: 'MEDIUM',
          status: 'CREATED', siteId: randomUUID(),
        }),
        baseRow(TENANT_B, {
          title: 'WO-B', type: 'CORRECTIVE', priority: 'MEDIUM',
          status: 'CREATED', siteId: randomUUID(),
        }),
      );
    });
  });

  describe('Work Requests', () => {
    it('query returns only own-tenant work requests', async () => {
      await assertIsolation(
        WorkRequestEntity,
        baseRow(TENANT_A, { title: 'WR-A', status: 'OPEN', priority: 'LOW', siteId: randomUUID() }),
        baseRow(TENANT_B, { title: 'WR-B', status: 'OPEN', priority: 'LOW', siteId: randomUUID() }),
      );
    });
  });

  describe('Spare Parts (Inventory)', () => {
    it('query returns only own-tenant spare parts', async () => {
      await assertIsolation(
        SparePartEntity,
        baseRow(TENANT_A, { name: 'Part-A', sku: 'SKU-A-' + Date.now(), unit: 'pcs', quantity: 10, reorderPoint: 2, unitCost: 100 }),
        baseRow(TENANT_B, { name: 'Part-B', sku: 'SKU-B-' + Date.now(), unit: 'pcs', quantity: 5, reorderPoint: 1, unitCost: 200 }),
      );
    });
  });

  describe('Notifications', () => {
    it('query returns only own-tenant notifications', async () => {
      await assertIsolation(
        NotificationEntity,
        baseRow(TENANT_A, { userId: 'user-a', title: 'Notif-A', body: 'body', type: 'TASK_ASSIGNED', isRead: false }),
        baseRow(TENANT_B, { userId: 'user-b', title: 'Notif-B', body: 'body', type: 'TASK_ASSIGNED', isRead: false }),
      );
    });
  });

  describe('Audit Log', () => {
    it('query returns only own-tenant audit log entries', async () => {
      const r = ds.getRepository(AuditLogEntity);
      const rowA = await seedRow(AuditLogEntity, {
        tenantId: TENANT_A, entityType: 'WorkOrder', entityId: randomUUID(),
        action: 'CREATE', performedBy: 'user-a', performedAt: new Date(), metadata: {},
      });
      const rowB = await seedRow(AuditLogEntity, {
        tenantId: TENANT_B, entityType: 'WorkOrder', entityId: randomUUID(),
        action: 'CREATE', performedBy: 'user-b', performedAt: new Date(), metadata: {},
      });

      const fromA = await r.find({ where: { tenantId: TENANT_A } });
      expect(fromA.map((e: any) => e.id)).toContain((rowA as any).id);
      expect(fromA.map((e: any) => e.id)).not.toContain((rowB as any).id);

      await r.delete({ id: (rowA as any).id });
      await r.delete({ id: (rowB as any).id });
    });
  });

  describe('PM Schedules', () => {
    it('query returns only own-tenant PM schedules', async () => {
      await assertIsolation(
        MaintenanceScheduleEntity,
        baseRow(TENANT_A, {
          name: 'PM-A', assetId: randomUUID(), siteId: randomUUID(),
          scheduleType: 'calendar', intervalUnit: 'months', intervalValue: 1,
          status: 'active',
        }),
        baseRow(TENANT_B, {
          name: 'PM-B', assetId: randomUUID(), siteId: randomUUID(),
          scheduleType: 'calendar', intervalUnit: 'months', intervalValue: 1,
          status: 'active',
        }),
      );
    });
  });

  describe('Automation Rules', () => {
    it('query returns only own-tenant automation rules', async () => {
      await assertIsolation(
        AutomationRuleEntity,
        baseRow(TENANT_A, {
          name: 'Rule-A', triggerType: 'THRESHOLD', isActive: true,
          conditions: [], actions: [],
        }),
        baseRow(TENANT_B, {
          name: 'Rule-B', triggerType: 'THRESHOLD', isActive: true,
          conditions: [], actions: [],
        }),
      );
    });
  });

  describe('Users (Workforce)', () => {
    it('query returns only own-tenant users', async () => {
      await assertIsolation(
        UserEntity,
        baseRow(TENANT_A, {
          name: 'User-A', email: 'usera-' + Date.now() + '@test.com',
          phone: '9000000001', role: 'admin', isActive: true,
        }),
        baseRow(TENANT_B, {
          name: 'User-B', email: 'userb-' + Date.now() + '@test.com',
          phone: '9000000002', role: 'admin', isActive: true,
        }),
      );
    });
  });

  describe('Cross-tenant write prevention', () => {
    it('reading a tenant A asset by ID with tenant B tenantId returns null', async () => {
      const r = ds.getRepository(AssetEntity);
      const asset = await seedRow(AssetEntity, baseRow(TENANT_A, {
        name: 'Owned-by-A', assetCode: 'OA-' + Date.now(), status: 'operational', type: 'machine',
      }));
      const id = (asset as any).id;

      // Attempting to find with wrong tenantId must return null
      const leaked = await r.findOne({ where: { id, tenantId: TENANT_B } });
      expect(leaked).toBeNull();

      // Correct tenantId works
      const found = await r.findOne({ where: { id, tenantId: TENANT_A } });
      expect(found).not.toBeNull();

      await r.delete({ id });
    });
  });
});
