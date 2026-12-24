// The request classes in api-contracts read decorator metadata when they load.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import { MAX_SLA_TARGET_MINUTES as API_MAX_SLA_TARGET_MINUTES } from '@aiopsxpert/api-contracts';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';
import { MAX_SLA_TARGET_MINUTES, parseSlaMinutes, readRequestFailure } from './breakdown-sla-form';

function textKeys({ breakdownSla }: Pick<typeof en, 'breakdownSla'>): string[] {
  return [...Object.keys(breakdownSla), ...Object.keys(breakdownSla.priorities)].sort();
}

describe('Breakdown SLA target form', () => {
  it('#93 TC1 SLA minutes must be whole numbers from 1 to 43200', () => {
    expect(parseSlaMinutes('1')).toBe(1);
    expect(parseSlaMinutes('43200')).toBe(43_200);
    expect(parseSlaMinutes(' 60 ')).toBe(60);

    for (const refusedText of ['', ' ', '0', '-5', '1.5', '43201', '1e3', '1,000', 'abc']) {
      expect(parseSlaMinutes(refusedText), `"${refusedText}"`).toBeNull();
    }
  });

  it("#93 the form's limit is the API's limit", () => {
    expect(MAX_SLA_TARGET_MINUTES).toBe(API_MAX_SLA_TARGET_MINUTES);
  });

  it('#93 a refused request is a conflict, missing access or a plain failure', () => {
    expect(readRequestFailure(new ApiRequestError('stale', 409, 'ERROR_VERSION_CONFLICT'))).toBe('conflict');
    expect(readRequestFailure(new ApiRequestError('no', 403, 'ERROR_FORBIDDEN'))).toBe('noAccess');
    expect(readRequestFailure(new ApiRequestError('broken', 500, 'ERROR_INTERNAL'))).toBe('failed');
    expect(readRequestFailure(new TypeError('Failed to fetch'))).toBe('failed');
  });

  it.each(Object.entries({ bn, es, fr, hi, si, te }))('#93 every text of the screen exists in language "%s"', (_language, texts) => {
    expect(textKeys(texts)).toEqual(textKeys(en));
  });
});
