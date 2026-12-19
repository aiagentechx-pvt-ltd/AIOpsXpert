import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { CalibrationCertificate, CalibrationIntervalType, CalibrationSchedule } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmCalibrationScheduleRepository } from './typeorm-calibration-schedule.repository';
import { TypeOrmCalibrationCertificateRepository } from './typeorm-calibration-certificate.repository';
import { CalibrationScheduleEntity } from '../entities/calibration-schedule.entity';
import { CalibrationCertificateEntity } from '../entities/calibration-certificate.entity';

describe('Tenant Isolation Integration (Calibration)', () => {
  // tenantId, id and assetId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const NOW = new Date('2026-12-19T12:00:00Z');
  const YESTERDAY = new Date('2026-12-18T12:00:00Z');
  const SHARED_CERTIFICATE_NUMBER = 'CAL-0001';

  let scheduleRepo: TypeOrmCalibrationScheduleRepository;
  let certificateRepo: TypeOrmCalibrationCertificateRepository;
  let certificateOfB: CalibrationCertificate;

  function overdueScheduleFor(tenantId: string): CalibrationSchedule {
    return {
      id: uuidv4(),
      tenantId,
      assetId: uuidv4(),
      intervalType: CalibrationIntervalType.Days,
      intervalValue: 30,
      nextDueDate: YESTERDAY,
      standardReference: 'ISO 17025',
      autoCreateWorkOrder: true,
      responsibleRole: 'technician',
      isActive: true,
      version: 1,
    };
  }

  function certificateFor(tenantId: string): CalibrationCertificate {
    return {
      id: uuidv4(),
      tenantId,
      calibrationRecordId: uuidv4(),
      certificateNumber: SHARED_CERTIFICATE_NUMBER,
      issuedBy: 'quality-lead',
      issuedAt: NOW,
      validUntil: new Date('2027-12-19T12:00:00Z'),
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    scheduleRepo = new TypeOrmCalibrationScheduleRepository(AppDataSource.getRepository(CalibrationScheduleEntity));
    certificateRepo = new TypeOrmCalibrationCertificateRepository(
      AppDataSource.getRepository(CalibrationCertificateEntity),
    );

    await scheduleRepo.save(overdueScheduleFor(TENANT_A));
    await scheduleRepo.save(overdueScheduleFor(TENANT_B));
    await certificateRepo.save(certificateFor(TENANT_A));
    certificateOfB = await certificateRepo.save(certificateFor(TENANT_B));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(CalibrationCertificateEntity).delete({ tenantId });
      await AppDataSource.getRepository(CalibrationScheduleEntity).delete({ tenantId });
    }

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#16 TC4 the calibration job's due list for tenant A excludes tenant B", async () => {
    const dueForA = await scheduleRepo.findDue(TENANT_A, NOW);
    const overdueForA = await scheduleRepo.findOverdue(TENANT_A, NOW);

    expect(dueForA).toHaveLength(1);
    expect(dueForA[0].tenantId).toBe(TENANT_A);
    expect(overdueForA).toHaveLength(1);
    expect(overdueForA[0].tenantId).toBe(TENANT_A);
  });

  it('#16 TC4b a certificate number is unique within a tenant but not across tenants', async () => {
    // beforeAll stored SHARED_CERTIFICATE_NUMBER for both tenants, so the same number in two tenants is allowed.
    await expect(certificateRepo.save(certificateFor(TENANT_A))).rejects.toThrow(
      /UQ_calibration_certificate_tenant_number/,
    );

    const storedCertificateOfB = await certificateRepo.findById(TENANT_B, certificateOfB.id);
    expect(storedCertificateOfB?.certificateNumber).toBe(SHARED_CERTIFICATE_NUMBER);
  });
});
