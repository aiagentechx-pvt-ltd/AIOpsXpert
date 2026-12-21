// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  BREAKDOWN_REASON_NAME_MAX_LENGTH,
  CreateBreakdownReasonRequest,
  UpdateBreakdownReasonRequest,
} from './breakdown-reason.dto';
import { TransitionTaskRequest } from '../index';

async function failedFields<T extends object>(requestClass: new () => T, body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(requestClass, body));
  return errors.map((error) => error.property);
}

describe('Breakdown reason request contracts (#79)', () => {
  it('#79 TC1 a breakdown reason needs a name of 1 to 100 characters', async () => {
    expect(await failedFields(CreateBreakdownReasonRequest, { name: '' })).toContain('name');
    expect(await failedFields(CreateBreakdownReasonRequest, { name: '   ' })).toContain('name');
    expect(await failedFields(CreateBreakdownReasonRequest, { name: 'x'.repeat(BREAKDOWN_REASON_NAME_MAX_LENGTH + 1) })).toContain('name');
    expect(await failedFields(CreateBreakdownReasonRequest, { name: '  Belt snapped  ' })).toEqual([]);
    expect(await failedFields(CreateBreakdownReasonRequest, { name: 'x'.repeat(BREAKDOWN_REASON_NAME_MAX_LENGTH) })).toEqual([]);
  });

  it('#79 TC2 renaming a reason requires the version the user saw', async () => {
    expect(await failedFields(UpdateBreakdownReasonRequest, { name: 'Motor overheated' })).toContain('expectedVersion');
    expect(await failedFields(UpdateBreakdownReasonRequest, { name: 'Motor overheated', expectedVersion: 0 })).toContain(
      'expectedVersion',
    );
    expect(await failedFields(UpdateBreakdownReasonRequest, { name: 'Motor overheated', expectedVersion: 3 })).toEqual([]);
  });

  it('#79 TC3 a completion may carry a reason id, which must be a uuid', async () => {
    const completion = { expectedVersion: 2 };

    expect(await failedFields(TransitionTaskRequest, { ...completion, breakdownReasonId: 'belt-snapped' })).toContain(
      'breakdownReasonId',
    );
    expect(await failedFields(TransitionTaskRequest, completion)).toEqual([]);
    expect(
      await failedFields(TransitionTaskRequest, { ...completion, breakdownReasonId: '7d5f0c8e-2b1a-4c3d-9e8f-1a2b3c4d5e6f' }),
    ).toEqual([]);
  });
});
