import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { CalibrationIntervalType, CalibrationSchedule } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { CalibrationScheduleEntity } from '../entities/calibration-schedule.entity';
import { TypeOrmCalibrationScheduleRepository } from './typeorm-calibration-schedule.repository';

// Errors are checked by name and message: the API's exception filter picks the HTTP status by error name.
describe('One calibration schedule for each standard of an asset', () => {
  // tenantId, id and assetId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const ASSET = uuidv4();
  const REFUSAL = {
    name: 'ValidationError',
    message: 'This asset already has a calibration schedule for the standard "ISO 17025".',
  };

  let scheduleRepo: TypeOrmCalibrationScheduleRepository;

  function scheduleWith(changed: Partial<CalibrationSchedule>): CalibrationSchedule {
    return {
      id: uuidv4(),
      tenantId: TENANT_A,
      assetId: ASSET,
      intervalType: CalibrationIntervalType.Days,
      intervalValue: 30,
      nextDueDate: new Date('2027-01-29T12:00:00Z'),
      standardReference: 'ISO 17025',
      autoCreateWorkOrder: true,
      responsibleRole: 'technician',
      isActive: true,
      version: 1,
      ...changed,
    };
  }

  async function storedStandards(): Promise<string[]> {
    const schedules = await scheduleRepo.findByAssetId(TENANT_A, ASSET);
    return schedules.map((schedule) => schedule.standardReference).sort();
  }

  async function deleteSchedulesOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(CalibrationScheduleEntity).delete({ tenantId });
    }
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    scheduleRepo = new TypeOrmCalibrationScheduleRepository(AppDataSource.getRepository(CalibrationScheduleEntity));
  });

  beforeEach(deleteSchedulesOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteSchedulesOfBothTenants();
    await AppDataSource.destroy();
  });

  it('#432 TC1 a standard is refused the second time: a second schedule', async () => {
    await scheduleRepo.save(scheduleWith({}));

    await expect(scheduleRepo.save(scheduleWith({}))).rejects.toMatchObject(REFUSAL);
    expect(await storedStandards()).toEqual(['ISO 17025']);
  });

  it('#432 TC1 a standard is refused the second time: another schedule changed to it', async () => {
    await scheduleRepo.save(scheduleWith({}));
    const other = await scheduleRepo.save(scheduleWith({ standardReference: 'ISO 9001' }));

    await expect(scheduleRepo.save({ ...other, standardReference: 'ISO 17025' })).rejects.toMatchObject(REFUSAL);
    expect(await storedStandards()).toEqual(['ISO 17025', 'ISO 9001']);
  });

  it.each([
    { scope: 'asset', changed: { assetId: uuidv4() } },
    { scope: 'tenant', changed: { tenantId: TENANT_B } },
  ])('#432 TC2 the standard is free for another $scope', async ({ changed }) => {
    await scheduleRepo.save(scheduleWith({}));

    await expect(scheduleRepo.save(scheduleWith(changed))).resolves.toMatchObject({
      ...changed,
      standardReference: 'ISO 17025',
    });
  });

  it('#432 any other database error passes through unchanged', async () => {
    await expect(scheduleRepo.save(scheduleWith({ assetId: 'not-a-uuid' }))).rejects.toMatchObject({
      name: 'QueryFailedError',
    });
  });
});
