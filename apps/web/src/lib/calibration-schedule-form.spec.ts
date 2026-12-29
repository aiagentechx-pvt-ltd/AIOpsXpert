import { ApiRequestError } from '@aiopsxpert/api-client';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { CalibrationIntervalType, type CalibrationSchedule } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { readAnswer } from './api-answer';
import { calibrationScheduleSchema, readCalibrationAssets, readScheduleSaveMessage } from './calibration-schedule-form';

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
});
