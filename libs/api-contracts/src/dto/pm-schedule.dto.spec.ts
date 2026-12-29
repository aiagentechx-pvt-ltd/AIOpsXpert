// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreatePmScheduleRequest, UpdatePmScheduleRequest } from './pm-schedule.dto';

const DEMO_ID = '00000000-0000-0000-0000-000000000001';
const SCHEDULE = {
  name: 'Lubricate the bearings',
  category: 'mechanical',
  assetId: DEMO_ID,
  siteId: DEMO_ID,
  checklistTemplateId: DEMO_ID,
  intervalType: 'days',
  intervalValue: 30,
};
/** One character for a reader, two for the database. */
const HEART = '❤️';

async function readRefusedFields(requestClass: new () => object, body: object): Promise<string[]> {
  const problems = await validate(plainToInstance(requestClass, body));
  return problems.map((problem) => problem.property);
}

describe('Maintenance schedule requests', () => {
  it.each([
    { value: '3650 days', result: 'accepted', sent: { intervalValue: 3650 }, refused: [] },
    { value: '3651 days', result: 'refused', sent: { intervalValue: 3651 }, refused: ['intervalValue'] },
    { value: '10,000 km', result: 'accepted', sent: { intervalType: 'odometer_km', intervalValue: 10_000 }, refused: [] },
    {
      value: '1,000,001 cycles',
      result: 'refused',
      sent: { intervalType: 'cycles', intervalValue: 1_000_001 },
      refused: ['intervalValue'],
    },
    { value: 'a name of 255 characters', result: 'accepted', sent: { name: 'n'.repeat(255) }, refused: [] },
    { value: 'a name of 256 characters', result: 'refused', sent: { name: 'n'.repeat(256) }, refused: ['name'] },
    { value: 'a name of 128 hearts', result: 'refused', sent: { name: HEART.repeat(128) }, refused: ['name'] },
    { value: 'an empty name', result: 'refused', sent: { name: '' }, refused: ['name'] },
    { value: 'null as its name', result: 'refused', sent: { name: null }, refused: ['name'] },
    { value: 'null as its interval type', result: 'refused', sent: { intervalType: null }, refused: ['intervalType'] },
  ])('#544 TC1 a schedule with $value is $result', async ({ sent, refused }) => {
    expect(await readRefusedFields(CreatePmScheduleRequest, { ...SCHEDULE, ...sent })).toEqual(refused);
    expect(await readRefusedFields(UpdatePmScheduleRequest, { intervalType: 'days', ...sent })).toEqual(refused);
  });

  it.each(['assetId', 'siteId', 'checklistTemplateId', 'procedureId', 'assignedPoolId', 'assignedVendorId'])(
    '#544 TC1 a schedule with a demo id is accepted, and with another text refused: %s',
    async (field) => {
      expect(await readRefusedFields(CreatePmScheduleRequest, { ...SCHEDULE, [field]: DEMO_ID })).toEqual([]);
      expect(await readRefusedFields(CreatePmScheduleRequest, { ...SCHEDULE, [field]: 'press-1' })).toEqual([field]);
    },
  );

  it('#544 a change that sends an interval without its type is held to 1,000,000', async () => {
    expect(await readRefusedFields(UpdatePmScheduleRequest, { intervalValue: 1_000_000 })).toEqual([]);
    expect(await readRefusedFields(UpdatePmScheduleRequest, { intervalValue: 1_000_001 })).toEqual(['intervalValue']);
  });
});
