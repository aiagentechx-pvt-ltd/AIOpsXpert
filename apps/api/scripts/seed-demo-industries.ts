/**
 * Demo seed — creates 3 industry tenants (Pharma, Textile, Hospital) with
 * real machine data, PM schedules, work orders, calibrations, and incidents.
 *
 * Usage:
 *   cd D:\Personal\my-start-up\aiopsxpert
 *   npx ts-node -r tsconfig-paths/register apps/api/scripts/seed-demo-industries.ts
 *
 * Idempotent — safe to re-run.
 * Tenant IDs must match the IAM seed-demo-industries.ts UUIDs.
 */

import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { resolve } from 'path';
import { DataSource } from 'typeorm';

dotenv.config({ path: resolve(__dirname, '../../../.env') });

import { SiteEntity } from '../../../libs/database/src/entities/site.entity';
import { TopologyNodeEntity } from '../../../libs/database/src/entities/topology-node.entity';
import { AssetCategoryEntity, AssetEntity } from '../../../libs/database/src/entities/asset.entity';
import { MaintenanceScheduleEntity } from '../../../libs/database/src/entities/pm-schedule.entity';
import { WorkOrderEntity, WorkOrderAssetEntity } from '../../../libs/database/src/entities/work-order.entity';
import { CalibrationScheduleEntity } from '../../../libs/database/src/entities/calibration-schedule.entity';
import { BatchEntity } from '../../../libs/database/src/entities/batch.entity';
import { BatchAssetLinkEntity } from '../../../libs/database/src/entities/batch-asset-link.entity';
import { IncidentEntity } from '../../../libs/database/src/entities/incident.entity';
import {
  SiteType, AssetType, AssetStatus, AssetOwnership,
  WorkOrderType, WorkOrderStatus, WorkOrderPriority,
  PmCategory, PmScheduleStatus, IntervalType,
  TopologyNodeType, IndustryType,
} from '@aiopsxpert/domain';
import { CalibrationIntervalType } from '@aiopsxpert/domain';

// ---------------------------------------------------------------------------
// DataSource — uses only the entities this script needs
// ---------------------------------------------------------------------------

const ScriptDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [
    SiteEntity, TopologyNodeEntity,
    AssetCategoryEntity, AssetEntity,
    MaintenanceScheduleEntity,
    WorkOrderEntity, WorkOrderAssetEntity,
    CalibrationScheduleEntity,
    BatchEntity, BatchAssetLinkEntity,
    IncidentEntity,
  ],
  synchronize: false,
});

// ---------------------------------------------------------------------------
// IAM-matched tenant / user IDs (must not change)
// ---------------------------------------------------------------------------

const PHARMA_TENANT  = '11100001-1111-4111-a111-111111111111';
const PHARMA_USER1   = '11100001-1111-4111-a111-111111111101'; // Rajesh Kumar
const PHARMA_USER2   = '11100001-1111-4111-a111-111111111102'; // Dr. Priya Sharma
const PHARMA_USER3   = '11100001-1111-4111-a111-111111111103'; // Vijay Mehta

const TEXTILE_TENANT = '22200002-2222-4222-a222-222222222221';
const TEXTILE_USER1  = '22200002-2222-4222-a222-222222222201'; // Suresh Patel
const TEXTILE_USER2  = '22200002-2222-4222-a222-222222222202'; // Ramesh Shah
const TEXTILE_USER3  = '22200002-2222-4222-a222-222222222203'; // Dinesh Joshi

const HOSPITAL_TENANT = '33300003-3333-4333-a333-333333333331';
const HOSPITAL_USER1  = '33300003-3333-4333-a333-333333333301'; // Ananya Reddy
const HOSPITAL_USER2  = '33300003-3333-4333-a333-333333333302'; // Dr. Sanjay Krishnan
// const HOSPITAL_USER3 = '33300003-3333-4333-a333-333333333303'; // Kavita Iyer

// Placeholder for required UUID fields with no FK constraint in DB
const PLACEHOLDER_CHECKLIST_TMPL = '00000000-0000-4000-a000-000000000001';

// ---------------------------------------------------------------------------
// Helper to compute future date
// ---------------------------------------------------------------------------

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

// ---------------------------------------------------------------------------
// PHARMA — SunPharma Manufacturing Plant, Visakhapatnam
// ---------------------------------------------------------------------------

async function seedPharma(ds: DataSource) {
  console.log('\n--- Seeding PHARMA (SunPharma) ---');

  const siteRepo     = ds.getRepository(SiteEntity);
  const topoRepo     = ds.getRepository(TopologyNodeEntity);
  const catRepo      = ds.getRepository(AssetCategoryEntity);
  const assetRepo    = ds.getRepository(AssetEntity);
  const pmRepo       = ds.getRepository(MaintenanceScheduleEntity);
  const woRepo       = ds.getRepository(WorkOrderEntity);
  const woaRepo      = ds.getRepository(WorkOrderAssetEntity);
  const calRepo      = ds.getRepository(CalibrationScheduleEntity);
  const batchRepo    = ds.getRepository(BatchEntity);
  const balinkRepo   = ds.getRepository(BatchAssetLinkEntity);
  const incidentRepo = ds.getRepository(IncidentEntity);

  const tid = PHARMA_TENANT;

  // Site
  const siteId = '11100001-0000-0000-0000-000000000100';
  if (!await siteRepo.findOne({ where: { id: siteId } })) {
    await siteRepo.save(Object.assign(new SiteEntity(), {
      id: siteId, tenantId: tid,
      name: 'SunPharma — Visakhapatnam Plant',
      address: 'Plot 47-B, APIIC Industrial Estate, Visakhapatnam, AP 530007',
      latitude: 17.6868, longitude: 83.2185,
      siteType: SiteType.Factory,
      geofenceRadiusMeters: 400,
      contactName: 'Vijay Mehta', contactPhone: '+91-9876543001',
    }));
    console.log('  Site created');
  }

  // Topology
  const topo1 = '11100001-0000-0000-0000-000000001100';
  const topo2 = '11100001-0000-0000-0000-000000001200';
  const topo3 = '11100001-0000-0000-0000-000000001300';

  if (!await topoRepo.findOne({ where: { id: topo1 } })) {
    await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
      id: topo1, tenantId: tid, parentId: null,
      nodeType: TopologyNodeType.PlantHospital,
      name: 'Tablet Block A', code: 'PH-TBA',
      materializedPath: `/${topo1}`, attributes: {}, isActive: true,
    }));
  }
  if (!await topoRepo.findOne({ where: { id: topo2 } })) {
    await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
      id: topo2, tenantId: tid, parentId: topo1,
      nodeType: TopologyNodeType.LineWardUnit,
      name: 'Tablet Compression Line', code: 'PH-TCL',
      materializedPath: `/${topo1}/${topo2}`, attributes: {}, isActive: true,
    }));
  }
  if (!await topoRepo.findOne({ where: { id: topo3 } })) {
    await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
      id: topo3, tenantId: tid, parentId: topo2,
      nodeType: TopologyNodeType.Zone,
      name: 'Zone TC-01 (Compression Room)', code: 'PH-TC01',
      materializedPath: `/${topo1}/${topo2}/${topo3}`, attributes: {}, isActive: true,
    }));
  }

  // Asset category
  const catId = '11100001-0000-0000-0000-000000000200';
  if (!await catRepo.findOne({ where: { id: catId } })) {
    await catRepo.save(Object.assign(new AssetCategoryEntity(), {
      id: catId, tenantId: tid,
      name: 'Pharma Manufacturing Equipment',
      industryType: IndustryType.Pharma,
      criticalityDefault: WorkOrderPriority.High,
      approvalStatus: 'active',
      regulatoryApprovals: ['Schedule M', 'GMP'],
    }));
  }

  // 12 assets
  const pharmaAssets = [
    { id: '11100001-0000-0000-0000-000000010001', name: 'Tablet Press #1',          mfr: 'Cadmach',           model: 'CPC-45',                   type: AssetType.Machine,     serial: 'PHARMA-TP1-0001', cal: false },
    { id: '11100001-0000-0000-0000-000000010002', name: 'Tablet Press #2',          mfr: 'Fette',             model: '2200i',                    type: AssetType.Machine,     serial: 'PHARMA-TP2-0002', cal: false },
    { id: '11100001-0000-0000-0000-000000010003', name: 'Fluid Bed Processor',      mfr: 'GEA Aeromatic',     model: 'MP-2',                     type: AssetType.Equipment,   serial: 'PHARMA-FBP-0003', cal: false },
    { id: '11100001-0000-0000-0000-000000010004', name: 'High Shear Granulator',    mfr: 'GEA Collette',      model: 'Gral 75',                  type: AssetType.Equipment,   serial: 'PHARMA-HSG-0004', cal: false },
    { id: '11100001-0000-0000-0000-000000010005', name: 'Capsule Filling Machine',  mfr: 'Bosch',             model: 'GKF 702',                  type: AssetType.Machine,     serial: 'PHARMA-CFM-0005', cal: false },
    { id: '11100001-0000-0000-0000-000000010006', name: 'Blister Packaging Line',   mfr: 'Romaco Siebler',    model: 'HM 1',                     type: AssetType.Machine,     serial: 'PHARMA-BPL-0006', cal: false },
    { id: '11100001-0000-0000-0000-000000010007', name: 'Analytical Balance',       mfr: 'Mettler Toledo',    model: 'XPR205',                   type: AssetType.Instrument,  serial: 'PHARMA-ABA-0007', cal: true  },
    { id: '11100001-0000-0000-0000-000000010008', name: 'Water Purification System',mfr: 'Millipore',         model: 'Milli-Q Integral 15',      type: AssetType.Equipment,   serial: 'PHARMA-WPS-0008', cal: true  },
    { id: '11100001-0000-0000-0000-000000010009', name: 'Autoclave',                mfr: 'Steris',            model: 'SV-116',                   type: AssetType.Equipment,   serial: 'PHARMA-ATC-0009', cal: true  },
    { id: '11100001-0000-0000-0000-000000010010', name: 'Stability Chamber',        mfr: 'Binder',            model: 'MK 720',                   type: AssetType.Equipment,   serial: 'PHARMA-STC-0010', cal: true  },
    { id: '11100001-0000-0000-0000-000000010011', name: 'HVAC Air Handling Unit',   mfr: 'Siemens',           model: 'AHU-P1',                   type: AssetType.Facility,    serial: 'PHARMA-AHU-0011', cal: false },
    { id: '11100001-0000-0000-0000-000000010012', name: 'Tablet Hardness Tester',   mfr: 'Alphatec',          model: 'ATL-100',                  type: AssetType.Instrument,  serial: 'PHARMA-THT-0012', cal: true  },
  ];

  for (const a of pharmaAssets) {
    if (!await assetRepo.findOne({ where: { id: a.id } })) {
      await assetRepo.save(Object.assign(new AssetEntity(), {
        id: a.id, tenantId: tid, name: a.name,
        categoryId: catId, assetType: a.type,
        serialNumber: a.serial, siteId, status: AssetStatus.Active,
        mobility: 'fixed', deployment: 'indoor', ownership: AssetOwnership.Owned,
        manufacturer: a.mfr, model: a.model,
        requiresCalibration: a.cal,
        calibrationStatus: a.cal ? 'due' : 'not_required',
        gpsEnabled: false,
      }));
    }
  }
  console.log('  12 pharma assets created');

  // 5 PM schedules
  const pharmaSchedules = [
    { id: '11100001-0000-0000-0000-000000020001', assetId: pharmaAssets[0].id, code: 'PHARMA-PM-001', name: 'Weekly Tablet Press Lubrication (Cadmach CPC-45)',      category: PmCategory.Mechanical, interval: 7,   permit: false },
    { id: '11100001-0000-0000-0000-000000020002', assetId: pharmaAssets[10].id,code: 'PHARMA-PM-002', name: 'Monthly HVAC Filter & Coil Inspection',                  category: PmCategory.Hvac,       interval: 30,  permit: false },
    { id: '11100001-0000-0000-0000-000000020003', assetId: pharmaAssets[8].id, code: 'PHARMA-PM-003', name: 'Quarterly Autoclave Validation (BQ Test)',               category: PmCategory.Safety,     interval: 90,  permit: true  },
    { id: '11100001-0000-0000-0000-000000020004', assetId: pharmaAssets[6].id, code: 'PHARMA-PM-004', name: 'Monthly Analytical Balance Calibration',                 category: PmCategory.Calibration,interval: 30,  permit: false },
    { id: '11100001-0000-0000-0000-000000020005', assetId: pharmaAssets[9].id, code: 'PHARMA-PM-005', name: 'Semi-annual Stability Chamber Qualification',            category: PmCategory.Calibration,interval: 180, permit: false },
  ];

  for (const pm of pharmaSchedules) {
    if (!await pmRepo.findOne({ where: { id: pm.id } })) {
      await pmRepo.save(Object.assign(new MaintenanceScheduleEntity(), {
        id: pm.id, tenantId: tid, code: pm.code, name: pm.name,
        description: pm.name, category: pm.category,
        assetId: pm.assetId, siteId,
        checklistTemplateId: PLACEHOLDER_CHECKLIST_TMPL,
        intervalType: IntervalType.Days, intervalValue: pm.interval,
        timezone: 'Asia/Kolkata', dualTriggerMode: 'time_only' as const,
        nextDueDate: daysFromNow(pm.interval),
        requiresLoto: false, requiresPermit: pm.permit,
        status: PmScheduleStatus.Active, autoCreateWorkOrder: true, isActive: true,
      }));
    }
  }
  console.log('  5 pharma PM schedules created');

  // 4 Work orders
  const pharmaWOs = [
    { id: '11100001-0000-0000-0000-000000030001', assetLinkId: '11100001-0000-0000-0000-000000040001', assetId: pharmaAssets[0].id,  title: 'Tablet Press #1 — punch & die wear check',        type: WorkOrderType.Maintenance, priority: WorkOrderPriority.Medium,   status: WorkOrderStatus.Created,     by: PHARMA_USER1 },
    { id: '11100001-0000-0000-0000-000000030002', assetLinkId: '11100001-0000-0000-0000-000000040002', assetId: pharmaAssets[3].id,  title: 'Granulator blade assembly — replacement due',     type: WorkOrderType.Breakdown,   priority: WorkOrderPriority.High,     status: WorkOrderStatus.InProgress,  by: PHARMA_USER3 },
    { id: '11100001-0000-0000-0000-000000030003', assetLinkId: '11100001-0000-0000-0000-000000040003', assetId: pharmaAssets[5].id,  title: 'Blister line — film web tension alarm',           type: WorkOrderType.Breakdown,   priority: WorkOrderPriority.Critical, status: WorkOrderStatus.Created,     by: PHARMA_USER3 },
    { id: '11100001-0000-0000-0000-000000030004', assetLinkId: '11100001-0000-0000-0000-000000040004', assetId: pharmaAssets[6].id,  title: 'Analytical balance calibration overdue',          type: WorkOrderType.Qco,         priority: WorkOrderPriority.Low,      status: WorkOrderStatus.Created,     by: PHARMA_USER2 },
  ];

  for (const wo of pharmaWOs) {
    if (!await woRepo.findOne({ where: { id: wo.id } })) {
      await woRepo.save(Object.assign(new WorkOrderEntity(), {
        id: wo.id, tenantId: tid, siteId,
        title: wo.title, type: wo.type, priority: wo.priority, status: wo.status,
        createdBy: wo.by, reassignmentCount: 0, progressPercentage: wo.status === WorkOrderStatus.InProgress ? 35 : 0,
      }));
      await woaRepo.save(Object.assign(new WorkOrderAssetEntity(), {
        id: wo.assetLinkId, tenantId: tid, workOrderId: wo.id, assetId: wo.assetId,
      }));
    }
  }
  console.log('  4 pharma work orders created');

  // 5 calibration schedules (for calibratable assets)
  const pharmaCalib = [
    { id: '11100001-0000-0000-0000-000000050001', assetId: pharmaAssets[6].id,  ref: 'ISO 8655 / Ph.Eur',         interval: 30,  role: 'QA' },
    { id: '11100001-0000-0000-0000-000000050002', assetId: pharmaAssets[7].id,  ref: 'USP <1231>',                interval: 90,  role: 'QA' },
    { id: '11100001-0000-0000-0000-000000050003', assetId: pharmaAssets[8].id,  ref: 'EN 285 / HTM 2010',         interval: 90,  role: 'QA' },
    { id: '11100001-0000-0000-0000-000000050004', assetId: pharmaAssets[9].id,  ref: 'ICH Q1A / Schedule M',      interval: 180, role: 'QA' },
    { id: '11100001-0000-0000-0000-000000050005', assetId: pharmaAssets[11].id, ref: 'BP 2023 Hardness Method',   interval: 30,  role: 'QA' },
  ];

  try {
    for (const c of pharmaCalib) {
      const exists = await calRepo.findOne({ where: { assetId: c.assetId, standardReference: c.ref } });
      if (!exists) {
        await calRepo.save(Object.assign(new CalibrationScheduleEntity(), {
          id: c.id, tenantId: tid, assetId: c.assetId,
          intervalType: CalibrationIntervalType.Days, intervalValue: c.interval,
          standardReference: c.ref,
          nextDueDate: daysFromNow(c.interval),
          autoCreateWorkOrder: true, responsibleRole: c.role, isActive: true,
        }));
      }
    }
    console.log('  5 pharma calibration schedules created');
  } catch (e: any) {
    console.warn(`  [SKIP] Calibration schedules: ${e.message?.split('\n')[0]} — run migrations first`);
  }

  // 2 batches + asset links
  const batch1Id = '11100001-0000-0000-0000-000000060001';
  const batch2Id = '11100001-0000-0000-0000-000000060002';

  try {
    if (!await batchRepo.findOne({ where: { id: batch1Id } })) {
      await batchRepo.save(Object.assign(new BatchEntity(), {
        id: batch1Id, tenantId: tid, batchNumber: 'TAB-2026-0052',
        productCode: 'ATORV-10', productName: 'Atorvastatin 10mg Tablets',
        status: 'in_clearance' as any, targetQuantity: 500000, unitOfMeasure: 'tablet',
        createdBy: PHARMA_USER2,
      }));
      await balinkRepo.save(Object.assign(new BatchAssetLinkEntity(), {
        id: '11100001-0000-0000-0000-000000060010', tenantId: tid,
        batchId: batch1Id, assetId: pharmaAssets[0].id, linkedBy: PHARMA_USER2,
      }));
    }
    if (!await batchRepo.findOne({ where: { id: batch2Id } })) {
      await batchRepo.save(Object.assign(new BatchEntity(), {
        id: batch2Id, tenantId: tid, batchNumber: 'TAB-2026-0051',
        productCode: 'METF-500', productName: 'Metformin 500mg Tablets',
        status: 'completed' as any, targetQuantity: 400000, actualQuantity: 398500, unitOfMeasure: 'tablet',
        createdBy: PHARMA_USER2, completedAt: new Date('2026-05-25T14:00:00Z'),
      }));
    }
    console.log('  2 pharma batches created');
  } catch (e: any) {
    console.warn(`  [SKIP] Batches: ${e.message?.split('\n')[0]} — run migrations first`);
  }

  // 1 incident
  const incId = '11100001-0000-0000-0000-000000070001';
  if (!await incidentRepo.findOne({ where: { id: incId } })) {
    await incidentRepo.save(Object.assign(new IncidentEntity(), {
      id: incId, tenantId: tid,
      title: 'Minor hydraulic fluid leak — Tablet Press #1',
      description: 'Minor hydraulic fluid leak at Tablet Press #1 (Cadmach CPC-45). Spill contained using absorbent pads. Area cleaned and inspected. No product contamination detected. Press taken offline for 45 minutes.',
      status: 'resolved' as any, priority: WorkOrderPriority.Medium,
      affectedAssetIds: [pharmaAssets[0].id], linkedWorkOrderIds: [], stakeholderIds: [PHARMA_USER1, PHARMA_USER2],
      triggeredAt: new Date('2026-05-24T09:15:00Z'),
      acknowledgedAt: new Date('2026-05-24T09:20:00Z'), acknowledgedBy: PHARMA_USER2,
      resolvedAt: new Date('2026-05-24T10:30:00Z'), resolvedBy: PHARMA_USER2,
      resolutionSummary: 'Hydraulic hose fitting replaced. Area cleared. Production resumed.',
    }));
  }
  console.log('  1 pharma incident created');
  console.log('  PHARMA complete.');
}

// ---------------------------------------------------------------------------
// TEXTILE — Arvind Mills, Ahmedabad
// ---------------------------------------------------------------------------

async function seedTextile(ds: DataSource) {
  console.log('\n--- Seeding TEXTILE (Arvind Mills) ---');

  const siteRepo     = ds.getRepository(SiteEntity);
  const topoRepo     = ds.getRepository(TopologyNodeEntity);
  const catRepo      = ds.getRepository(AssetCategoryEntity);
  const assetRepo    = ds.getRepository(AssetEntity);
  const pmRepo       = ds.getRepository(MaintenanceScheduleEntity);
  const woRepo       = ds.getRepository(WorkOrderEntity);
  const woaRepo      = ds.getRepository(WorkOrderAssetEntity);
  const incidentRepo = ds.getRepository(IncidentEntity);

  const tid = TEXTILE_TENANT;

  // Site
  const siteId = '22200002-0000-0000-0000-000000000100';
  if (!await siteRepo.findOne({ where: { id: siteId } })) {
    await siteRepo.save(Object.assign(new SiteEntity(), {
      id: siteId, tenantId: tid,
      name: 'Arvind Mills — Ahmedabad Spinning & Weaving Plant',
      address: 'Naroda Road, Ahmedabad, Gujarat 382330',
      latitude: 23.0555, longitude: 72.6521,
      siteType: SiteType.Factory,
      geofenceRadiusMeters: 500,
      contactName: 'Ramesh Shah', contactPhone: '+91-9876543002',
    }));
    console.log('  Site created');
  }

  // Topology (3 nodes)
  const topo1 = '22200002-0000-0000-0000-000000001100';
  const topo2 = '22200002-0000-0000-0000-000000001200';
  const topo3 = '22200002-0000-0000-0000-000000001300';

  if (!await topoRepo.findOne({ where: { id: topo1 } })) {
    await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
      id: topo1, tenantId: tid, parentId: null,
      nodeType: TopologyNodeType.PlantHospital,
      name: 'Spinning & Weaving Block', code: 'TX-SWB',
      materializedPath: `/${topo1}`, attributes: {}, isActive: true,
    }));
  }
  if (!await topoRepo.findOne({ where: { id: topo2 } })) {
    await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
      id: topo2, tenantId: tid, parentId: topo1,
      nodeType: TopologyNodeType.LineWardUnit,
      name: 'Spinning Section', code: 'TX-SPIN',
      materializedPath: `/${topo1}/${topo2}`, attributes: {}, isActive: true,
    }));
  }
  if (!await topoRepo.findOne({ where: { id: topo3 } })) {
    await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
      id: topo3, tenantId: tid, parentId: topo1,
      nodeType: TopologyNodeType.LineWardUnit,
      name: 'Weaving Hall', code: 'TX-WEAV',
      materializedPath: `/${topo1}/${topo3}`, attributes: {}, isActive: true,
    }));
  }

  // Asset category
  const catId = '22200002-0000-0000-0000-000000000200';
  if (!await catRepo.findOne({ where: { id: catId } })) {
    await catRepo.save(Object.assign(new AssetCategoryEntity(), {
      id: catId, tenantId: tid,
      name: 'Textile Machinery',
      industryType: IndustryType.Textile,
      criticalityDefault: WorkOrderPriority.High,
      approvalStatus: 'active',
      regulatoryApprovals: [],
    }));
  }

  // 12 assets
  const textileAssets = [
    { id: '22200002-0000-0000-0000-000000010001', name: 'Ring Frame #1',              mfr: 'Lakshmi Machine Works',  model: 'LRT 1008',        type: AssetType.Machine,   serial: 'TEXTI-RF1-0001' },
    { id: '22200002-0000-0000-0000-000000010002', name: 'Ring Frame #2',              mfr: 'Lakshmi Machine Works',  model: 'LRT 1008',        type: AssetType.Machine,   serial: 'TEXTI-RF2-0002' },
    { id: '22200002-0000-0000-0000-000000010003', name: 'Vortex Spinner',             mfr: 'Murata Machinery',       model: 'MVS 861',         type: AssetType.Machine,   serial: 'TEXTI-VXS-0003' },
    { id: '22200002-0000-0000-0000-000000010004', name: 'Air Jet Loom #1',            mfr: 'Tsudakoma',              model: 'ZAX-9100',        type: AssetType.Machine,   serial: 'TEXTI-AJL-0004' },
    { id: '22200002-0000-0000-0000-000000010005', name: 'Air Jet Loom #2',            mfr: 'Tsudakoma',              model: 'ZAX-9100',        type: AssetType.Machine,   serial: 'TEXTI-AJL-0005' },
    { id: '22200002-0000-0000-0000-000000010006', name: 'Rapier Loom',                mfr: 'Picanol',                model: 'Omni Plus 800',   type: AssetType.Machine,   serial: 'TEXTI-RAP-0006' },
    { id: '22200002-0000-0000-0000-000000010007', name: 'Carding Machine',            mfr: 'Trutzschler',            model: 'TC 15',           type: AssetType.Machine,   serial: 'TEXTI-CDG-0007' },
    { id: '22200002-0000-0000-0000-000000010008', name: 'Circular Knitting Machine',  mfr: 'Mayer & Cie',            model: 'MV3.2 S',         type: AssetType.Machine,   serial: 'TEXTI-CKM-0008' },
    { id: '22200002-0000-0000-0000-000000010009', name: 'Flat Knitting Machine',      mfr: 'Stoll',                  model: 'CMS 530 HP',      type: AssetType.Machine,   serial: 'TEXTI-FKM-0009' },
    { id: '22200002-0000-0000-0000-000000010010', name: 'Package Dyeing Machine',     mfr: 'Thies',                  model: 'Eco-Bloc Plus',   type: AssetType.Equipment, serial: 'TEXTI-PDM-0010' },
    { id: '22200002-0000-0000-0000-000000010011', name: 'Stenter Frame',              mfr: 'Brückner',               model: 'POWER-FRAME',     type: AssetType.Equipment, serial: 'TEXTI-STF-0011' },
    { id: '22200002-0000-0000-0000-000000010012', name: 'Automated Cutting System',   mfr: 'Gerber',                 model: 'Paragon HX',      type: AssetType.Equipment, serial: 'TEXTI-ACS-0012' },
  ];

  for (const a of textileAssets) {
    if (!await assetRepo.findOne({ where: { id: a.id } })) {
      await assetRepo.save(Object.assign(new AssetEntity(), {
        id: a.id, tenantId: tid, name: a.name,
        categoryId: catId, assetType: a.type,
        serialNumber: a.serial, siteId, status: AssetStatus.Active,
        mobility: 'fixed', deployment: 'indoor', ownership: AssetOwnership.Owned,
        manufacturer: a.mfr, model: a.model,
        requiresCalibration: false, calibrationStatus: 'not_required', gpsEnabled: false,
      }));
    }
  }
  console.log('  12 textile assets created');

  // 5 PM schedules
  const textilePMs = [
    { id: '22200002-0000-0000-0000-000000020001', assetId: textileAssets[3].id, code: 'TEXTI-PM-001', name: 'Weekly Air Jet Loom Reed Cleaning',                    category: PmCategory.Mechanical,  interval: 7  },
    { id: '22200002-0000-0000-0000-000000020002', assetId: textileAssets[0].id, code: 'TEXTI-PM-002', name: 'Weekly Ring Frame Spindle Lubrication',                 category: PmCategory.Mechanical,  interval: 7  },
    { id: '22200002-0000-0000-0000-000000020003', assetId: textileAssets[9].id, code: 'TEXTI-PM-003', name: 'Monthly Dyeing Machine Temperature Sensor Calibration', category: PmCategory.Electrical,  interval: 30 },
    { id: '22200002-0000-0000-0000-000000020004', assetId: textileAssets[6].id, code: 'TEXTI-PM-004', name: 'Monthly Carding Cylinder Surface Inspection',           category: PmCategory.Mechanical,  interval: 30 },
    { id: '22200002-0000-0000-0000-000000020005', assetId: textileAssets[10].id,code: 'TEXTI-PM-005', name: 'Quarterly Stenter Chain & Clip Inspection',             category: PmCategory.Mechanical,  interval: 90 },
  ];

  for (const pm of textilePMs) {
    if (!await pmRepo.findOne({ where: { id: pm.id } })) {
      await pmRepo.save(Object.assign(new MaintenanceScheduleEntity(), {
        id: pm.id, tenantId: tid, code: pm.code, name: pm.name,
        description: pm.name, category: pm.category,
        assetId: pm.assetId, siteId,
        checklistTemplateId: PLACEHOLDER_CHECKLIST_TMPL,
        intervalType: IntervalType.Days, intervalValue: pm.interval,
        timezone: 'Asia/Kolkata', dualTriggerMode: 'time_only' as const,
        nextDueDate: daysFromNow(pm.interval),
        requiresLoto: false, requiresPermit: false,
        status: PmScheduleStatus.Active, autoCreateWorkOrder: true, isActive: true,
      }));
    }
  }
  console.log('  5 textile PM schedules created');

  // 4 Work orders
  const textileWOs = [
    { id: '22200002-0000-0000-0000-000000030001', aId: '22200002-0000-0000-0000-000000040001', assetId: textileAssets[5].id,  title: 'Rapier Loom — weft insertion failure (shuttle jam)',      type: WorkOrderType.Breakdown,   priority: WorkOrderPriority.High,     status: WorkOrderStatus.InProgress,  by: TEXTILE_USER3 },
    { id: '22200002-0000-0000-0000-000000030002', aId: '22200002-0000-0000-0000-000000040002', assetId: textileAssets[0].id,  title: 'Ring Frame #1 — 30 spindle bearing replacements',         type: WorkOrderType.Maintenance, priority: WorkOrderPriority.Medium,   status: WorkOrderStatus.Created,     by: TEXTILE_USER3 },
    { id: '22200002-0000-0000-0000-000000030003', aId: '22200002-0000-0000-0000-000000040003', assetId: textileAssets[9].id,  title: 'Dyeing machine — temperature controller fault',           type: WorkOrderType.Breakdown,   priority: WorkOrderPriority.Critical, status: WorkOrderStatus.Created,     by: TEXTILE_USER1 },
    { id: '22200002-0000-0000-0000-000000030004', aId: '22200002-0000-0000-0000-000000040004', assetId: textileAssets[10].id, title: 'Stenter — heating element #3 burnout',                    type: WorkOrderType.Maintenance, priority: WorkOrderPriority.Low,      status: WorkOrderStatus.Created,     by: TEXTILE_USER2 },
  ];

  for (const wo of textileWOs) {
    if (!await woRepo.findOne({ where: { id: wo.id } })) {
      await woRepo.save(Object.assign(new WorkOrderEntity(), {
        id: wo.id, tenantId: tid, siteId,
        title: wo.title, type: wo.type, priority: wo.priority, status: wo.status,
        createdBy: wo.by, reassignmentCount: 0, progressPercentage: wo.status === WorkOrderStatus.InProgress ? 45 : 0,
      }));
      await woaRepo.save(Object.assign(new WorkOrderAssetEntity(), {
        id: wo.aId, tenantId: tid, workOrderId: wo.id, assetId: wo.assetId,
      }));
    }
  }
  console.log('  4 textile work orders created');

  // 1 incident (near-miss)
  const incId = '22200002-0000-0000-0000-000000070001';
  if (!await incidentRepo.findOne({ where: { id: incId } })) {
    await incidentRepo.save(Object.assign(new IncidentEntity(), {
      id: incId, tenantId: tid,
      title: 'Near-miss: Worker hand near Ring Frame drafting zone',
      description: 'Near-miss incident: Worker\'s hand came dangerously close to the Ring Frame #1 drafting zone during an unguarded cleaning procedure. Production halted immediately. Job Safety Analysis (JSA) raised. Machine guarding audit scheduled.',
      status: 'investigating' as any, priority: WorkOrderPriority.High,
      affectedAssetIds: [textileAssets[0].id], linkedWorkOrderIds: [], stakeholderIds: [TEXTILE_USER1, TEXTILE_USER2],
      triggeredAt: new Date('2026-05-23T11:40:00Z'),
      acknowledgedAt: new Date('2026-05-23T11:45:00Z'), acknowledgedBy: TEXTILE_USER2,
    }));
  }
  console.log('  1 textile near-miss incident created');
  console.log('  TEXTILE complete.');
}

// ---------------------------------------------------------------------------
// HOSPITAL — Apollo Healthcare, Hyderabad
// ---------------------------------------------------------------------------

async function seedHospital(ds: DataSource) {
  console.log('\n--- Seeding HOSPITAL (Apollo Healthcare) ---');

  const siteRepo     = ds.getRepository(SiteEntity);
  const topoRepo     = ds.getRepository(TopologyNodeEntity);
  const catRepo      = ds.getRepository(AssetCategoryEntity);
  const assetRepo    = ds.getRepository(AssetEntity);
  const pmRepo       = ds.getRepository(MaintenanceScheduleEntity);
  const woRepo       = ds.getRepository(WorkOrderEntity);
  const woaRepo      = ds.getRepository(WorkOrderAssetEntity);
  const calRepo      = ds.getRepository(CalibrationScheduleEntity);
  const incidentRepo = ds.getRepository(IncidentEntity);

  const tid = HOSPITAL_TENANT;

  // Site
  const siteId = '33300003-0000-0000-0000-000000000100';
  if (!await siteRepo.findOne({ where: { id: siteId } })) {
    await siteRepo.save(Object.assign(new SiteEntity(), {
      id: siteId, tenantId: tid,
      name: 'Apollo Healthcare — Hyderabad Main Hospital',
      address: 'Jubilee Hills Road No. 72, Hyderabad, Telangana 500033',
      latitude: 17.4239, longitude: 78.4374,
      siteType: SiteType.Hospital,
      geofenceRadiusMeters: 300,
      contactName: 'Dr. Sanjay Krishnan', contactPhone: '+91-9876543003',
    }));
    console.log('  Site created');
  }

  // Topology (5 nodes)
  const topo1 = '33300003-0000-0000-0000-000000001100'; // PlantHospital
  const topo2 = '33300003-0000-0000-0000-000000001200'; // ICU Wing
  const topo3 = '33300003-0000-0000-0000-000000001300'; // ICU Bay A
  const topo4 = '33300003-0000-0000-0000-000000001400'; // OT Block
  const topo5 = '33300003-0000-0000-0000-000000001500'; // Lab & Pathology

  const topoNodes = [
    { id: topo1, parentId: null,  type: TopologyNodeType.PlantHospital, name: 'Main Hospital Building',   code: 'HOSP-MHB',    path: `/${topo1}` },
    { id: topo2, parentId: topo1, type: TopologyNodeType.LineWardUnit,  name: 'ICU Wing',                 code: 'HOSP-ICU',    path: `/${topo1}/${topo2}` },
    { id: topo3, parentId: topo2, type: TopologyNodeType.Zone,          name: 'ICU Bay A (Beds 1–8)',      code: 'HOSP-ICU-A',  path: `/${topo1}/${topo2}/${topo3}` },
    { id: topo4, parentId: topo1, type: TopologyNodeType.LineWardUnit,  name: 'OT Block',                 code: 'HOSP-OT',     path: `/${topo1}/${topo4}` },
    { id: topo5, parentId: topo1, type: TopologyNodeType.LineWardUnit,  name: 'Lab & Pathology',          code: 'HOSP-LAB',    path: `/${topo1}/${topo5}` },
  ];
  for (const t of topoNodes) {
    if (!await topoRepo.findOne({ where: { id: t.id } })) {
      await topoRepo.save(Object.assign(new TopologyNodeEntity(), {
        id: t.id, tenantId: tid, parentId: t.parentId,
        nodeType: t.type, name: t.name, code: t.code,
        materializedPath: t.path, attributes: {}, isActive: true,
      }));
    }
  }

  // Asset categories
  const catHighId = '33300003-0000-0000-0000-000000000201';
  const catMedId  = '33300003-0000-0000-0000-000000000202';
  for (const [id, name, crit] of [[catHighId, 'Life Support Equipment', WorkOrderPriority.Critical], [catMedId, 'Diagnostic Instruments', WorkOrderPriority.High]] as any[]) {
    if (!await catRepo.findOne({ where: { id } })) {
      await catRepo.save(Object.assign(new AssetCategoryEntity(), {
        id, tenantId: tid, name,
        industryType: IndustryType.Hospital,
        criticalityDefault: crit, approvalStatus: 'active', regulatoryApprovals: ['NABH', 'AERB'],
      }));
    }
  }

  // 12 hospital assets with AEM flags in customAttributes
  const hospAssets = [
    { id: '33300003-0000-0000-0000-000000010001', name: 'Ventilator #1 (ICU)',        mfr: 'Maquet',               model: 'Servo-i',             type: AssetType.Equipment,  serial: 'HOSP-VNT-0001', catId: catHighId, cal: false, aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010002', name: 'Ventilator #2 (ICU)',        mfr: 'Dräger',               model: 'Evita Infinity V500', type: AssetType.Equipment,  serial: 'HOSP-VNT-0002', catId: catHighId, cal: false, aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010003', name: 'Patient Monitor #1',         mfr: 'Philips',              model: 'IntelliVue MX700',    type: AssetType.Instrument, serial: 'HOSP-PM1-0003', catId: catMedId,  cal: true,  aem: true,  aemCat: 'medium_risk' },
    { id: '33300003-0000-0000-0000-000000010004', name: 'Patient Monitor #2',         mfr: 'Philips',              model: 'IntelliVue MX700',    type: AssetType.Instrument, serial: 'HOSP-PM2-0004', catId: catMedId,  cal: true,  aem: true,  aemCat: 'medium_risk' },
    { id: '33300003-0000-0000-0000-000000010005', name: 'MRI Scanner 1.5T',           mfr: 'GE Healthcare',        model: 'Signa Artist',        type: AssetType.Equipment,  serial: 'HOSP-MRI-0005', catId: catHighId, cal: false, aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010006', name: 'CT Scanner',                 mfr: 'Siemens Healthineers', model: 'SOMATOM go.Up',       type: AssetType.Equipment,  serial: 'HOSP-CTS-0006', catId: catHighId, cal: true,  aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010007', name: 'Ultrasound System',          mfr: 'Philips',              model: 'Affiniti 70G',        type: AssetType.Instrument, serial: 'HOSP-USC-0007', catId: catMedId,  cal: false, aem: true,  aemCat: 'medium_risk' },
    { id: '33300003-0000-0000-0000-000000010008', name: 'Dialysis Machine #1',        mfr: 'Fresenius',            model: '4008S HDF',           type: AssetType.Equipment,  serial: 'HOSP-DLY-0008', catId: catHighId, cal: false, aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010009', name: 'Dialysis Machine #2',        mfr: 'Fresenius',            model: '4008S HDF',           type: AssetType.Equipment,  serial: 'HOSP-DLY-0009', catId: catHighId, cal: false, aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010010', name: 'Electrosurgical Unit',       mfr: 'Stryker',              model: 'Quantum HD',          type: AssetType.Equipment,  serial: 'HOSP-ESU-0010', catId: catMedId,  cal: false, aem: true,  aemCat: 'medium_risk' },
    { id: '33300003-0000-0000-0000-000000010011', name: 'Anaesthesia Machine',        mfr: 'Dräger',               model: 'Primus Infinity',     type: AssetType.Equipment,  serial: 'HOSP-ANA-0011', catId: catHighId, cal: false, aem: true,  aemCat: 'high_risk'   },
    { id: '33300003-0000-0000-0000-000000010012', name: 'Steam Sterilizer',           mfr: 'Getinge',              model: 'HS33',                type: AssetType.Equipment,  serial: 'HOSP-STZ-0012', catId: catMedId,  cal: true,  aem: true,  aemCat: 'medium_risk' },
  ];

  for (const a of hospAssets) {
    if (!await assetRepo.findOne({ where: { id: a.id } })) {
      await assetRepo.save(Object.assign(new AssetEntity(), {
        id: a.id, tenantId: tid, name: a.name,
        categoryId: a.catId, assetType: a.type,
        serialNumber: a.serial, siteId, status: AssetStatus.Active,
        mobility: 'fixed', deployment: 'indoor', ownership: AssetOwnership.Owned,
        manufacturer: a.mfr, model: a.model,
        requiresCalibration: a.cal,
        calibrationStatus: a.cal ? 'due' : 'not_required',
        gpsEnabled: false,
        customAttributes: { aemEligible: a.aem, aemCategory: a.aemCat, isLifeSupport: a.aemCat === 'high_risk' },
      }));
    }
  }
  console.log('  12 hospital assets created');

  // 5 PM schedules
  const hospPMs = [
    { id: '33300003-0000-0000-0000-000000020001', assetId: hospAssets[0].id,  code: 'HOSP-PM-001', name: 'Monthly Ventilator Preventive Maintenance',          category: PmCategory.Mechanical, interval: 30,  permit: false },
    { id: '33300003-0000-0000-0000-000000020002', assetId: hospAssets[7].id,  code: 'HOSP-PM-002', name: 'Monthly Dialysis Machine PM',                        category: PmCategory.Mechanical, interval: 30,  permit: false },
    { id: '33300003-0000-0000-0000-000000020003', assetId: hospAssets[2].id,  code: 'HOSP-PM-003', name: 'Monthly Patient Monitor Functional Check',            category: PmCategory.Electrical, interval: 30,  permit: false },
    { id: '33300003-0000-0000-0000-000000020004', assetId: hospAssets[10].id, code: 'HOSP-PM-004', name: 'Semi-annual Anaesthesia Machine Full Service',        category: PmCategory.Mechanical, interval: 180, permit: true  },
    { id: '33300003-0000-0000-0000-000000020005', assetId: hospAssets[4].id,  code: 'HOSP-PM-005', name: 'Quarterly MRI Scanner Cryogen Level Check',          category: PmCategory.Facility,   interval: 90,  permit: false },
  ];

  for (const pm of hospPMs) {
    if (!await pmRepo.findOne({ where: { id: pm.id } })) {
      await pmRepo.save(Object.assign(new MaintenanceScheduleEntity(), {
        id: pm.id, tenantId: tid, code: pm.code, name: pm.name,
        description: pm.name, category: pm.category,
        assetId: pm.assetId, siteId,
        checklistTemplateId: PLACEHOLDER_CHECKLIST_TMPL,
        intervalType: IntervalType.Days, intervalValue: pm.interval,
        timezone: 'Asia/Kolkata', dualTriggerMode: 'time_only' as const,
        nextDueDate: daysFromNow(pm.interval),
        requiresLoto: false, requiresPermit: pm.permit,
        status: PmScheduleStatus.Active, autoCreateWorkOrder: true, isActive: true,
      }));
    }
  }
  console.log('  5 hospital PM schedules created');

  // 4 Work orders
  const hospWOs = [
    { id: '33300003-0000-0000-0000-000000030001', aId: '33300003-0000-0000-0000-000000040001', assetId: hospAssets[1].id,  title: 'ICU Ventilator #2 — high pressure alarm not silencing',       type: WorkOrderType.Breakdown,   priority: WorkOrderPriority.Critical, status: WorkOrderStatus.InProgress, by: HOSPITAL_USER1 },
    { id: '33300003-0000-0000-0000-000000030002', aId: '33300003-0000-0000-0000-000000040002', assetId: hospAssets[8].id,  title: 'Dialysis machine #2 — conductivity sensor fault',              type: WorkOrderType.Breakdown,   priority: WorkOrderPriority.High,     status: WorkOrderStatus.Created,    by: HOSPITAL_USER1 },
    { id: '33300003-0000-0000-0000-000000030003', aId: '33300003-0000-0000-0000-000000040003', assetId: hospAssets[4].id,  title: 'MRI Scanner — bore lighting lamp replacement',                 type: WorkOrderType.Maintenance, priority: WorkOrderPriority.Low,      status: WorkOrderStatus.Created,    by: HOSPITAL_USER2 },
    { id: '33300003-0000-0000-0000-000000030004', aId: '33300003-0000-0000-0000-000000040004', assetId: hospAssets[10].id, title: 'OT Anaesthesia machine — pre-operative season PM',             type: WorkOrderType.Qco,         priority: WorkOrderPriority.High,     status: WorkOrderStatus.Created,    by: HOSPITAL_USER2 },
  ];

  for (const wo of hospWOs) {
    if (!await woRepo.findOne({ where: { id: wo.id } })) {
      await woRepo.save(Object.assign(new WorkOrderEntity(), {
        id: wo.id, tenantId: tid, siteId,
        title: wo.title, type: wo.type, priority: wo.priority, status: wo.status,
        createdBy: wo.by, reassignmentCount: 0, progressPercentage: wo.status === WorkOrderStatus.InProgress ? 20 : 0,
      }));
      await woaRepo.save(Object.assign(new WorkOrderAssetEntity(), {
        id: wo.aId, tenantId: tid, workOrderId: wo.id, assetId: wo.assetId,
      }));
    }
  }
  console.log('  4 hospital work orders created');

  // 4 calibration schedules
  const hospCalib = [
    { id: '33300003-0000-0000-0000-000000050001', assetId: hospAssets[2].id,  ref: 'TJC / NABH EC.02.04.01',  interval: 180, role: 'Biomedical Engineer' },
    { id: '33300003-0000-0000-0000-000000050002', assetId: hospAssets[5].id,  ref: 'AERB Safety Code (Radiology)', interval: 365, role: 'Biomedical Engineer' },
    { id: '33300003-0000-0000-0000-000000050003', assetId: hospAssets[11].id, ref: 'ISO 11135 / Bowie-Dick',   interval: 30,  role: 'Biomedical Engineer' },
    { id: '33300003-0000-0000-0000-000000050004', assetId: hospAssets[3].id,  ref: 'TJC / NABH EC.02.04.01',  interval: 180, role: 'Biomedical Engineer' },
  ];

  try {
    for (const c of hospCalib) {
      const exists = await calRepo.findOne({ where: { assetId: c.assetId, standardReference: c.ref } });
      if (!exists) {
        await calRepo.save(Object.assign(new CalibrationScheduleEntity(), {
          id: c.id, tenantId: tid, assetId: c.assetId,
          intervalType: CalibrationIntervalType.Days, intervalValue: c.interval,
          standardReference: c.ref,
          nextDueDate: daysFromNow(c.interval),
          autoCreateWorkOrder: true, responsibleRole: c.role, isActive: true,
        }));
      }
    }
    console.log('  4 hospital calibration schedules created');
  } catch (e: any) {
    console.warn(`  [SKIP] Calibration schedules: ${e.message?.split('\n')[0]} — run migrations first`);
  }

  // 1 critical incident
  const incId = '33300003-0000-0000-0000-000000070001';
  if (!await incidentRepo.findOne({ where: { id: incId } })) {
    await incidentRepo.save(Object.assign(new IncidentEntity(), {
      id: incId, tenantId: tid,
      title: 'ICU Ventilator #2 alarm failure — patient on manual ventilation',
      description: 'ICU Ventilator #2 (Dräger Evita Infinity V500) high-pressure alarm failed to activate. Patient placed on manual ventilation for 12 minutes until backup ventilator deployed. RCA initiated. Biomedical team notified. NABH incident log updated.',
      status: 'investigating' as any, priority: WorkOrderPriority.Critical,
      affectedAssetIds: [hospAssets[1].id], linkedWorkOrderIds: [hospWOs[0].id], stakeholderIds: [HOSPITAL_USER1, HOSPITAL_USER2],
      triggeredAt: new Date('2026-05-26T02:18:00Z'),
      acknowledgedAt: new Date('2026-05-26T02:21:00Z'), acknowledgedBy: HOSPITAL_USER1,
    }));
  }
  console.log('  1 hospital critical incident created');
  console.log('  HOSPITAL complete.');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  await ScriptDataSource.initialize();
  console.log('Database connected.\n');

  await seedPharma(ScriptDataSource);
  await seedTextile(ScriptDataSource);
  await seedHospital(ScriptDataSource);

  console.log('\n=== MMS DEMO SEED COMPLETE ===');
  console.log('Pharma:   11100001-1111-4111-a111-111111111111 (12 assets, 5 PMs, 4 WOs, 5 cal, 2 batches, 1 incident)');
  console.log('Textile:  22200002-2222-4222-a222-222222222221 (12 assets, 5 PMs, 4 WOs, 1 incident)');
  console.log('Hospital: 33300003-3333-4333-a333-333333333331 (12 assets, 5 PMs, 4 WOs, 4 cal, 1 incident)');
  console.log('==============================\n');

  await ScriptDataSource.destroy();
}

main().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
