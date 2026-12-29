// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCalibrationScheduleDto, UpdateCalibrationScheduleDto } from './calibration.dto';
import { CreatePmScheduleRequest, UpdatePmScheduleRequest } from './pm-schedule.dto';

const createRequests = [CreatePmScheduleRequest, CreateCalibrationScheduleDto];
const changeRequests = [UpdatePmScheduleRequest, UpdateCalibrationScheduleDto];

/** The other fields are left out, so a create request always has errors besides the one looked for. */
async function isIntervalRefused(requestClass: new () => object, body: object): Promise<boolean> {
  const errors = await validate(plainToInstance(requestClass, body));
  return errors.some((error) => error.property === 'intervalValue');
}

describe('The interval of a maintenance or calibration schedule', () => {
  describe.each([...createRequests, ...changeRequests])('in %o', (requestClass) => {
    it.each([{ value: 0 }, { value: -1 }, { value: 1.5 }, { value: null }])(
      '#388 TC1 an interval of $value is refused',
      async ({ value }) => {
        expect(await isIntervalRefused(requestClass, { intervalValue: value })).toBe(true);
      },
    );

    it('#388 TC2 an interval of 1 or none is accepted: 1', async () => {
      expect(await isIntervalRefused(requestClass, { intervalValue: 1 })).toBe(false);
    });
  });

  it.each(changeRequests)('#388 TC2 an interval of 1 or none is accepted: none in %o', async (requestClass) => {
    expect(await isIntervalRefused(requestClass, {})).toBe(false);
  });
});
