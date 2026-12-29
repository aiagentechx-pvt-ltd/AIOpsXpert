import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { CalibrationIntervalType, CalibrationSchedule } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { CalibrationScheduleEntity } from '../entities/calibration-schedule.entity';
import { TypeOrmCalibrationScheduleRepository } from './typeorm-calibration-schedule.repository';

/** The due date for which a schedule last got a work order. Needs DATABASE_URL to name a migrated database. */
describe('Work order due date of a calibration schedule', () => {
  // tenantId, id and assetId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const DUE_DATE = new Date('2026-12-01T10:30:15.123Z');
  const NEXT_DUE_DATE = new Date('2026-12-31T10:30:15.123Z');

  let scheduleRepo: TypeOrmCalibrationScheduleRepository;
  let schedule: CalibrationSchedule;

  async function deleteSchedules(): Promise<void> {
    await AppDataSource.getRepository(CalibrationScheduleEntity).delete({ tenantId: TENANT_A });
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    scheduleRepo = new TypeOrmCalibrationScheduleRepository(AppDataSource.getRepository(CalibrationScheduleEntity));
  });

  beforeEach(async () => {
    await deleteSchedules();
    schedule = await scheduleRepo.save({
      id: uuidv4(),
      tenantId: TENANT_A,
      assetId: uuidv4(),
      intervalType: CalibrationIntervalType.Days,
      intervalValue: 30,
      nextDueDate: DUE_DATE,
      standardReference: 'ISO 17025',
      autoCreateWorkOrder: true,
      responsibleRole: 'technician',
      isActive: true,
      version: 1,
    });
  });

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteSchedules();
    await AppDataSource.destroy();
  });

  it('#416 TC4 the date is stored and read back', async () => {
    expect((await scheduleRepo.findById(TENANT_A, schedule.id))?.lastWorkOrderDueDate).toBeNull();

    await scheduleRepo.markWorkOrderCreated(TENANT_A, schedule.id, DUE_DATE);

    const [due] = await scheduleRepo.findDue(TENANT_A, DUE_DATE);
    expect(due).toMatchObject({ lastWorkOrderDueDate: DUE_DATE, nextDueDate: DUE_DATE });
  });

  it('#416 TC4 a due date that moved in the meantime stays', async () => {
    await scheduleRepo.save({ ...schedule, nextDueDate: NEXT_DUE_DATE });

    await scheduleRepo.markWorkOrderCreated(TENANT_A, schedule.id, DUE_DATE);

    expect(await scheduleRepo.findById(TENANT_A, schedule.id)).toMatchObject({
      lastWorkOrderDueDate: DUE_DATE,
      nextDueDate: NEXT_DUE_DATE,
    });
  });

  it('#416 TC4 a schedule that was read earlier does not bring the old date back', async () => {
    await scheduleRepo.markWorkOrderCreated(TENANT_A, schedule.id, DUE_DATE);

    await scheduleRepo.save({ ...schedule, lastWorkOrderDueDate: undefined, responsibleRole: 'supervisor' });

    expect(await scheduleRepo.findById(TENANT_A, schedule.id)).toMatchObject({
      lastWorkOrderDueDate: DUE_DATE,
      responsibleRole: 'supervisor',
    });
  });

  it('#416 TC4 another tenant cannot store a date', async () => {
    await scheduleRepo.markWorkOrderCreated(TENANT_B, schedule.id, DUE_DATE);

    expect((await scheduleRepo.findById(TENANT_A, schedule.id))?.lastWorkOrderDueDate).toBeNull();
  });
});
