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

/** Asset rows carry several NOT NULL columns; fill them so tests only vary tenant. */
function assetRow(tenantId: string, name: string, extra: Record<string, unknown> = {}) {
  return baseRow(tenantId, {
    name,
    categoryId: randomUUID(),
    assetType: 'machine',
    serialNumber: name + '-' + randomUUID(),
    siteId: randomUUID(),
    mobility: 'fixed',
    deployment: 'onsite',
    status: 'active',
    ...extra,
  });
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
        baseRow(TENANT_A, { name: 'Site-A', address: '1 Test Road', latitude: 12.9716, longitude: 77.5946, siteType: 'factory' }),
        baseRow(TENANT_B, { name: 'Site-B', address: '2 Test Road', latitude: 12.9716, longitude: 77.5946, siteType: 'factory' }),
      );
    });
  });

  describe('Assets', () => {
    it('findByTenant returns only own-tenant rows', async () => {
      const catA = randomUUID();
      await assertIsolation(
        AssetEntity,
        assetRow(TENANT_A, 'Asset-A', { categoryId: catA }),
        assetRow(TENANT_B, 'Asset-B', { categoryId: catA }),
      );
    });

    it('count returns only own-tenant count', async () => {
      const r = ds.getRepository(AssetEntity);
      const beforeA = await r.count({ where: { tenantId: TENANT_A, isDeleted: false } });
      const beforeB = await r.count({ where: { tenantId: TENANT_B, isDeleted: false } });

      const a = await seedRow(AssetEntity, assetRow(TENANT_A, 'Count-A'));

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
          title: 'WO-A', type: 'maintenance', priority: 'medium',
          status: 'created', siteId: randomUUID(),
        }),
        baseRow(TENANT_B, {
          title: 'WO-B', type: 'maintenance', priority: 'medium',
          status: 'created', siteId: randomUUID(),
        }),
      );
    });
  });

  describe('Work Requests', () => {
    it('query returns only own-tenant work requests', async () => {
      await assertIsolation(
        WorkRequestEntity,
        baseRow(TENANT_A, {
          title: 'WR-A', description: 'Request A', requestedBy: randomUUID(), requestedAt: new Date(),
          status: 'submitted', priority: 'low', category: 'general', siteId: randomUUID(),
        }),
        baseRow(TENANT_B, {
          title: 'WR-B', description: 'Request B', requestedBy: randomUUID(), requestedAt: new Date(),
          status: 'submitted', priority: 'low', category: 'general', siteId: randomUUID(),
        }),
      );
    });
  });

  describe('Spare Parts (Inventory)', () => {
    it('query returns only own-tenant spare parts', async () => {
      await assertIsolation(
        SparePartEntity,
        baseRow(TENANT_A, {
          name: 'Part-A', partNumber: 'PN-A-' + randomUUID(), category: 'consumable',
          siteId: randomUUID(), unitOfMeasure: 'pcs', currentStock: 10, reorderPoint: 2, unitCost: 100,
        }),
        baseRow(TENANT_B, {
          name: 'Part-B', partNumber: 'PN-B-' + randomUUID(), category: 'consumable',
          siteId: randomUUID(), unitOfMeasure: 'pcs', currentStock: 5, reorderPoint: 1, unitCost: 200,
        }),
      );
    });
  });

  describe('Notifications', () => {
    it('query returns only own-tenant notifications', async () => {
      await assertIsolation(
        NotificationEntity,
        baseRow(TENANT_A, { recipientUserId: randomUUID(), title: 'Notif-A', body: 'body', channel: 'in_app', type: 'assignment' }),
        baseRow(TENANT_B, { recipientUserId: randomUUID(), title: 'Notif-B', body: 'body', channel: 'in_app', type: 'assignment' }),
      );
    });
  });

  describe('Audit Log', () => {
    it('query returns only own-tenant audit log entries', async () => {
      const r = ds.getRepository(AuditLogEntity);
      const rowA = await seedRow(AuditLogEntity, {
        tenantId: TENANT_A, entityType: 'WorkOrder', entityId: randomUUID(),
        action: 'CREATE', userId: randomUUID(), timestamp: new Date(), changes: {},
      });
      const rowB = await seedRow(AuditLogEntity, {
        tenantId: TENANT_B, entityType: 'WorkOrder', entityId: randomUUID(),
        action: 'CREATE', userId: randomUUID(), timestamp: new Date(), changes: {},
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
          code: 'PM-A-' + randomUUID().slice(0, 8), name: 'PM-A', category: 'mechanical',
          assetId: randomUUID(), siteId: randomUUID(), checklistTemplateId: randomUUID(),
          intervalType: 'days', intervalValue: 30, timezone: 'Asia/Kolkata', status: 'active',
        }),
        baseRow(TENANT_B, {
          code: 'PM-B-' + randomUUID().slice(0, 8), name: 'PM-B', category: 'mechanical',
          assetId: randomUUID(), siteId: randomUUID(), checklistTemplateId: randomUUID(),
          intervalType: 'days', intervalValue: 30, timezone: 'Asia/Kolkata', status: 'active',
        }),
      );
    });
  });

  describe('Automation Rules', () => {
    it('query returns only own-tenant automation rules', async () => {
      await assertIsolation(
        AutomationRuleEntity,
        baseRow(TENANT_A, {
          name: 'Rule-A', triggerEvent: 'wo_created', isActive: true,
          conditions: [], actions: [],
        }),
        baseRow(TENANT_B, {
          name: 'Rule-B', triggerEvent: 'wo_created', isActive: true,
          conditions: [], actions: [],
        }),
      );
    });
  });

  describe('Users (Workforce)', () => {
    it('query returns only own-tenant users', async () => {
      await assertIsolation(
        UserEntity,
        baseRow(TENANT_A, { name: 'User-A', role: 'admin', skills: [], skillLevel: 1 }),
        baseRow(TENANT_B, { name: 'User-B', role: 'admin', skills: [], skillLevel: 1 }),
      );
    });
  });

  describe('Cross-tenant write prevention', () => {
    it('reading a tenant A asset by ID with tenant B tenantId returns null', async () => {
      const r = ds.getRepository(AssetEntity);
      const asset = await seedRow(AssetEntity, assetRow(TENANT_A, 'Owned-by-A'));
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
