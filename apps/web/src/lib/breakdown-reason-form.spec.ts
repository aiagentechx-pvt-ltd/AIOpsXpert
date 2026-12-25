// The request classes in api-contracts read decorator metadata when they load.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import {
  BREAKDOWN_REASON_NAME_MAX_LENGTH as API_NAME_MAX_LENGTH,
  BreakdownReasonResponse,
} from '@aiopsxpert/api-contracts';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';
import { parseReasonName, REASON_NAME_MAX_LENGTH, readSaveFailure, sortReasonsByName, withSavedReason } from './breakdown-reason-form';

const beltSnapped: BreakdownReasonResponse = { id: 'reason-belt', name: 'Belt snapped', isActive: true, version: 1 };
const sensorFault: BreakdownReasonResponse = { id: 'reason-sensor', name: 'Sensor fault', isActive: true, version: 1 };
const alignment: BreakdownReasonResponse = { id: 'reason-alignment', name: 'alignment lost', isActive: true, version: 1 };

describe('Breakdown reason form', () => {
  it('#85 TC1 a reason name must be 1 to 100 characters', () => {
    expect(parseReasonName('B')).toBe('B');
    expect(parseReasonName('  Belt snapped ')).toBe('Belt snapped');
    expect(parseReasonName('x'.repeat(100))).toBe('x'.repeat(100));
    expect(parseReasonName(` ${'x'.repeat(100)} `)).toBe('x'.repeat(100));

    expect(parseReasonName('')).toBeNull();
    expect(parseReasonName('   ')).toBeNull();
    expect(parseReasonName('x'.repeat(101))).toBeNull();
  });

  it("#85 the form's limit is the API's limit", () => {
    expect(REASON_NAME_MAX_LENGTH).toBe(API_NAME_MAX_LENGTH);
  });

  it('#85 a refused save is a used name, a conflict, missing access or a plain failure', () => {
    expect(readSaveFailure(new ApiRequestError('used', 400, 'ERROR_VALIDATION'))).toBe('nameTaken');
    expect(readSaveFailure(new ApiRequestError('stale', 409, 'ERROR_VERSION_CONFLICT'))).toBe('conflict');
    expect(readSaveFailure(new ApiRequestError('no', 403, 'ERROR_FORBIDDEN'))).toBe('noAccess');
    expect(readSaveFailure(new ApiRequestError('broken', 500, 'ERROR_INTERNAL'))).toBe('failed');
    expect(readSaveFailure(new TypeError('Failed to fetch'))).toBe('failed');
  });

  it('#85 reasons are listed by name, whatever their capitals', () => {
    expect(sortReasonsByName([sensorFault, beltSnapped, alignment])).toEqual([alignment, beltSnapped, sensorFault]);
  });

  it('#85 a new reason joins the list by name', () => {
    expect(withSavedReason([beltSnapped, sensorFault], alignment)).toEqual([alignment, beltSnapped, sensorFault]);
  });

  it('#85 a changed reason replaces its earlier row and moves to its new place', () => {
    const renamed: BreakdownReasonResponse = { ...beltSnapped, name: 'V-belt snapped', isActive: false, version: 2 };

    expect(withSavedReason([beltSnapped, sensorFault], renamed)).toEqual([sensorFault, renamed]);
  });

  it.each(Object.entries({ bn, es, fr, hi, si, te }))('#85 every text of the screen exists in language "%s"', (_language, texts) => {
    expect(Object.keys(texts.breakdownReasons).sort()).toEqual(Object.keys(en.breakdownReasons).sort());
  });
});
