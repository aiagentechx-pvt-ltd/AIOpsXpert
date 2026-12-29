import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { AppDataSource } from '../data-source';
import { TypeOrmWorkOrderRepository } from './work-order.repository';
import { TypeOrmAssetRepository } from './typeorm-asset.repository';
import { TypeOrmSparePartRepository } from './typeorm-spare-part.repository';
import { TypeOrmInvoiceRepository } from './typeorm-invoice.repository';
import { WorkOrderEntity, WorkOrderAssetEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';
import { AssetEntity } from '../entities/asset.entity';
import { SparePartEntity } from '../entities/spare-part.entity';
import { InvoiceEntity } from '../entities/invoice.entity';
import { InvoiceLineItemEntity } from '../entities/invoice-line-item.entity';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';
import { WorkOrderStatus, WorkOrderPriority, WorkOrderType, InvoiceStatus, AssetStatus, AssetType } from '@aiopsxpert/domain';
import type { WorkOrderHistory } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

describe('Tenant Isolation Integration (Database)', () => {
  // tenant_id / vendor_id / contract_id are uuid columns, so these keys must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const VENDOR_ID = uuidv4();
  const CONTRACT_ID = uuidv4();

  let workOrderRepo: TypeOrmWorkOrderRepository;
  let assetRepo: TypeOrmAssetRepository;
  let partRepo: TypeOrmSparePartRepository;
  let invoiceRepo: TypeOrmInvoiceRepository;

  beforeAll(async () => {
    // Connect to test database (ensure test env var is set)
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    workOrderRepo = new TypeOrmWorkOrderRepository(
      AppDataSource.getRepository(WorkOrderEntity),
      AppDataSource.getRepository(WorkOrderAssetEntity),
      AppDataSource.getRepository(WorkOrderHistoryEntity),
      AppDataSource.getRepository(InspectionEntity),
      AppDataSource.getRepository(InspectionItemEntity),
    );
    assetRepo = new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity));
    partRepo = new TypeOrmSparePartRepository(AppDataSource.getRepository(SparePartEntity));
    invoiceRepo = new TypeOrmInvoiceRepository(
      AppDataSource.getRepository(InvoiceEntity),
      AppDataSource.getRepository(InvoiceLineItemEntity),
    );

    // Seed identical data for both tenants
    await seedTenantData(TENANT_A);
    await seedTenantData(TENANT_B);
  });

  afterAll(async () => {
    // Cleanup
    await AppDataSource.getRepository(WorkOrderHistoryEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(WorkOrderHistoryEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(AssetEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(AssetEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(SparePartEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(SparePartEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(InvoiceEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(InvoiceEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function seedTenantData(tenantId: string) {
    // Seed 5 Assets
    for (let i = 0; i < 5; i++) {
      await assetRepo.save({
        id: uuidv4(),
        tenantId,
        name: `Asset ${i} - ${tenantId}`,
        categoryId: 'cat1',
        siteId: 'site1',
        assetType: AssetType.Machine,
        serialNumber: `SN-${uuidv4()}`,
        mobility: 'fixed',
        deployment: 'onsite',
        status: AssetStatus.Active,
        criticality: 'high',
        metadata: {},
        isDeleted: i === 4, // Soft delete the 5th asset
      } as any);
    }

    // Seed 5 Work Orders
    for (let i = 0; i < 5; i++) {
      await workOrderRepo.save({
        id: uuidv4(),
        tenantId,
        siteId: 'site1',
        type: WorkOrderType.Breakdown,
        priority: WorkOrderPriority.High,
        status: i === 0 ? WorkOrderStatus.Created : WorkOrderStatus.Completed, // 1 created, 4 completed
        title: `WO ${i}`,
        description: 'Test WO',
        createdBy: 'user1',
        createdAt: new Date(),
        reassignmentCount: 0,
        progressPercentage: 0,
        version: 1,
      });
    }

    // Seed 5 Invoices
    for (let i = 0; i < 5; i++) {
      await invoiceRepo.create({
        id: uuidv4(),
        tenantId,
        // Both tenants deliberately reuse the same numbers: invoice_number is unique
        // per tenant, so this also guards migration 1782000070000 from regressing.
        invoiceNumber: `INV-${i}`,
        vendorId: VENDOR_ID,
        contractId: CONTRACT_ID,
        totalAmount: 1000,
        currency: 'USD',
        status: InvoiceStatus.Draft,
        submittedAt: new Date(),
        lineItems: [],
        createdBy: 'user1',
        createdAt: new Date(),
        updatedAt: new Date(),
        version: 1,
      });
    }
  }

  async function seedHistory(tenantId: string, workOrderId: string, eventType: string): Promise<void> {
    await workOrderRepo.saveWorkOrderHistory({
      id: uuidv4(),
      tenantId,
      workOrderId,
      eventType,
      timestamp: new Date(),
      metadata: {},
    });
  }

  function sortById(history: WorkOrderHistory[]): WorkOrderHistory[] {
    return [...history].sort((first, second) => first.id.localeCompare(second.id));
  }

  describe('WorkOrderRepository Isolation', () => {
    it('should strictly return only records for Tenant A on list/findAll', async () => {
      const results = await workOrderRepo.findByTenant(TENANT_A, { skip: 0, take: 50 });
      expect(results.items.length).toBe(5);
      expect(results.total).toBe(5);

      // Verify no leakage
      results.items.forEach((wo: any) => {
        expect(wo.tenantId).toBe(TENANT_A);
      });
    });

    it('should not leak cross-tenant data during aggregations (calculateSlaCompliance)', async () => {
      const metricsA = await workOrderRepo.calculateSlaCompliance(TENANT_A, new Date('2020-01-01'), new Date('2030-01-01'));
      // Regardless of the internal math, the base query must restrict to TENANT_A.
      // If it leaked, it would count TENANT_B's as well. Since we seeded 5, total should be 5.
      expect(metricsA.totalCompleted).toBe(4);
    });

    it('#321 TC2 history of many work orders matches loading it one by one', async () => {
      const pumpWorkOrderId = uuidv4();
      const fanWorkOrderId = uuidv4();
      await seedHistory(TENANT_A, pumpWorkOrderId, 'created');
      await seedHistory(TENANT_A, fanWorkOrderId, 'created');
      await seedHistory(TENANT_A, pumpWorkOrderId, 'assigned');

      const history = await workOrderRepo.listHistoryByWorkOrders(TENANT_A, [pumpWorkOrderId, fanWorkOrderId]);

      const historyOneByOne = [
        ...(await workOrderRepo.listWorkOrderHistory(TENANT_A, pumpWorkOrderId)),
        ...(await workOrderRepo.listWorkOrderHistory(TENANT_A, fanWorkOrderId)),
      ];
      expect(historyOneByOne).toHaveLength(3);
      // Neither method sets an order, so the rows are compared by id.
      expect(sortById(history)).toEqual(sortById(historyOneByOne));
    });

    it("#321 TC3 another tenant's history is never returned", async () => {
      const ownWorkOrderId = uuidv4();
      const otherTenantWorkOrderId = uuidv4();
      await seedHistory(TENANT_A, ownWorkOrderId, 'created');
      await seedHistory(TENANT_B, otherTenantWorkOrderId, 'created');

      const history = await workOrderRepo.listHistoryByWorkOrders(TENANT_A, [ownWorkOrderId, otherTenantWorkOrderId]);

      expect(history.map((entry) => entry.workOrderId)).toEqual([ownWorkOrderId]);
    });

    it('#321 TC4 an empty list of work orders returns no history without a query', async () => {
      const historyEntityRepo = AppDataSource.getRepository(WorkOrderHistoryEntity);
      const findSpy = vi.spyOn(historyEntityRepo, 'find');
      const watchedWorkOrderRepo = new TypeOrmWorkOrderRepository(
        AppDataSource.getRepository(WorkOrderEntity),
        AppDataSource.getRepository(WorkOrderAssetEntity),
        historyEntityRepo,
        AppDataSource.getRepository(InspectionEntity),
        AppDataSource.getRepository(InspectionItemEntity),
      );
      try {
        expect(await watchedWorkOrderRepo.listHistoryByWorkOrders(TENANT_A, [])).toEqual([]);
        expect(findSpy).not.toHaveBeenCalled();
      } finally {
        findSpy.mockRestore();
      }
    });
  });

  describe('AssetRepository Isolation', () => {
    it('should list exactly the non-deleted items for Tenant B', async () => {
      const results = await assetRepo.findByTenant(TENANT_B, { skip: 0, take: 10 });
      expect(results.items.length).toBe(4); // 5 seeded, 1 soft-deleted

      results.items.forEach((asset: any) => {
        expect(asset.tenantId).toBe(TENANT_B);
      });
    });

    it('should properly isolate searches', async () => {
      // Both tenants seed an "Asset 0"; tenant A must see only its own.
      const results = await assetRepo.search(TENANT_A, 'Asset 0');
      expect(results).toHaveLength(1);
      expect(results.every((asset: any) => asset.tenantId === TENANT_A)).toBe(true);
    });

    it('should properly isolate counts', async () => {
      const count = await assetRepo.countByTenant(TENANT_A);
      expect(count).toBe(4); // Non-deleted
    });
  });

  describe('InvoiceRepository Isolation', () => {
    it('should only return Tenant A invoices by vendor', async () => {
      const invoices = await invoiceRepo.findByVendor(TENANT_A, VENDOR_ID);
      expect(invoices.length).toBe(5);
      invoices.forEach((inv: any) => {
        expect(inv.tenantId).toBe(TENANT_A);
      });
    });
  });
});
