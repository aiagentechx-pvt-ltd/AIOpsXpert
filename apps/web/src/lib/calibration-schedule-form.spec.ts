import { ApiRequestError } from '@aiopsxpert/api-client';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { CalibrationIntervalType, type CalibrationSchedule } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import {
  calibrationScheduleSchema,
  readAnswer,
  findSchedule,
  readCalibrationAssets,
  readScheduleSaveMessage,
  readScheduleValues,
  toScheduleChange,
} from './calibration-schedule-form';

/** The API's answer, which the clients type as the bare result. */
function answerWith<Result>(data?: Result): Result {
  return { success: true, data, intlCode: 'SUCCESS_OK' } as Result;
}

describe('the calibration schedule form', () => {
  it('#314 TC1 only assets that need calibration are offered', () => {
    const wrench = { id: 'wrench', requiresCalibration: true } as AssetResponseDto;
    const forklift = { id: 'forklift', requiresCalibration: false } as AssetResponseDto;

    expect(readCalibrationAssets(answerWith([forklift, wrench]))).toEqual([wrench]);
  });

  it.each([
    { answer: 'an empty list', assets: [] },
    { answer: 'no data', assets: undefined },
  ])('#314 TC2 an answer without assets gives an empty list: $answer', ({ assets }) => {
    expect(readCalibrationAssets(answerWith<AssetResponseDto[]>(assets))).toEqual([]);
  });

  it('#314 the calibration list shows the schedules the API sent', () => {
    const schedules = [{ id: 'schedule-1' }] as CalibrationSchedule[];

    expect(readAnswer(answerWith(schedules))).toEqual(schedules);
  });

  describe('#314 TC3 a typed interval is read as a number, and zero is refused', () => {
    const typedForm = {
      assetId: 'wrench',
      intervalType: CalibrationIntervalType.Days,
      standardReference: 'ISO 17025',
      responsibleRole: 'Quality Manager',
      autoCreateWorkOrder: true,
    };

    it('reads "30" as 30', () => {
      const schedule = calibrationScheduleSchema.parse({ ...typedForm, intervalValue: '30' });

      expect(schedule.intervalValue).toBe(30);
    });

    it.each(['0', '', '1.5', '-1'])('refuses "%s"', (intervalValue) => {
      const result = calibrationScheduleSchema.safeParse({ ...typedForm, intervalValue });

      expect(result.error?.issues.map((issue) => issue.message)).toEqual(['Interval must be a whole number of at least 1']);
    });
  });

  it('#432 TC3 a refused schedule shows the reason, any other failure the general text', () => {
    const reason = 'This asset already has a calibration schedule for the standard "ISO 17025".';
    const messageFor = (error: unknown) => readScheduleSaveMessage(error, 'Not saved');

    expect(messageFor(new ApiRequestError(reason, 400))).toBe(reason);
    expect(messageFor(new ApiRequestError('An unexpected error occurred', 500))).toBe('Not saved');
    expect(messageFor(new TypeError('Failed to fetch'))).toBe('Not saved');
  });

  describe('#333 changing a saved schedule', () => {
    const scheduleId = '0b0e7c1c-6f0f-4c56-9b0a-3f1f0a4f7d11';
    const savedSchedule: CalibrationSchedule = {
      id: scheduleId,
      tenantId: 'tenant-1',
      assetId: 'wrench',
      intervalType: CalibrationIntervalType.Days,
      intervalValue: 30,
      nextDueDate: new Date('2027-01-28'),
      standardReference: 'ISO 17025',
      autoCreateWorkOrder: false,
      responsibleRole: 'Quality Manager',
      tolerance: '±0.01mm',
      isActive: true,
      version: 1,
    };

    it('#333 TC1 a saved schedule fills the form, and the form gives the request', () => {
      const values = readScheduleValues(savedSchedule);
      const change = toScheduleChange(calibrationScheduleSchema.parse({ ...values, intervalValue: '45' }));

      expect(values).toEqual({
        assetId: 'wrench',
        intervalType: CalibrationIntervalType.Days,
        intervalValue: 30,
        standardReference: 'ISO 17025',
        responsibleRole: 'Quality Manager',
        tolerance: '±0.01mm',
        autoCreateWorkOrder: false,
      });
      expect(change).toEqual({
        intervalType: CalibrationIntervalType.Days,
        intervalValue: 45,
        standardReference: 'ISO 17025',
        responsibleRole: 'Quality Manager',
        tolerance: '±0.01mm',
        autoCreateWorkOrder: false,
      });
    });

    it('#333 a schedule without a tolerance can be saved, and a cleared tolerance is sent', () => {
      const withoutTolerance = { ...savedSchedule, tolerance: null } as unknown as CalibrationSchedule;

      const change = toScheduleChange(calibrationScheduleSchema.parse(readScheduleValues(withoutTolerance)));

      expect(change.tolerance).toBe('');
    });

    it('#333 a schedule is found by its id', async () => {
      const getSchedule = async () => answerWith(savedSchedule);

      expect(await findSchedule(scheduleId, getSchedule)).toEqual(savedSchedule);
    });

    it('#333 an unknown schedule is not a failed load', async () => {
      const refuse = async () => {
        throw new ApiRequestError('CalibrationSchedule not found', 404);
      };

      expect(await findSchedule(scheduleId, refuse)).toBeNull();
    });

    it('#333 an address that holds no id is an unknown schedule', async () => {
      const failOnWrongId = async () => {
        throw new ApiRequestError('An unexpected error occurred', 500);
      };

      expect(await findSchedule('records', failOnWrongId)).toBeNull();
    });

    it.each([
      { failure: 'the API fails', getSchedule: () => Promise.reject(new ApiRequestError('An unexpected error occurred', 500)) },
      { failure: 'the API is down', getSchedule: () => Promise.reject(new TypeError('Failed to fetch')) },
      { failure: 'the answer has no data', getSchedule: async () => answerWith<CalibrationSchedule>() },
    ])('#333 a failed load is passed on: $failure', async ({ getSchedule }) => {
      await expect(findSchedule(scheduleId, getSchedule)).rejects.toThrow();
    });
  });
});
