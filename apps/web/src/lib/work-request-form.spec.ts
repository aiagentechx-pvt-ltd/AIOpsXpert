import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import { WorkRequestCategory } from '@aiopsxpert/domain';
import { readSendFailure, readSites, toWorkRequest, type WorkRequestForm } from './work-request-form';

const SITE_ID = '3f0c2a52-6b1e-4c39-9d55-0c6a3c1f7a10';
const ASSET_ID = '8a4f1f0e-0d6c-4f7b-8a35-5b8c2f1d9e21';

const FILLED_FORM: WorkRequestForm = {
  title: 'Pump leaks',
  description: 'Oil under pump 3',
  requestedBy: 'Asha',
  priority: 'high',
  category: WorkRequestCategory.Mechanical,
  siteId: SITE_ID,
  assetId: '',
};

const GENERAL_TEXT = 'The request could not be sent. Please try again.';

describe('Work request form', () => {
  it('#443 TC1 a request has its site and leaves out an empty asset', () => {
    expect(toWorkRequest(FILLED_FORM)).toStrictEqual({
      title: 'Pump leaks',
      description: 'Oil under pump 3',
      requestedBy: 'Asha',
      priority: 'high',
      category: 'mechanical',
      siteId: SITE_ID,
    });
    expect(toWorkRequest({ ...FILLED_FORM, assetId: ASSET_ID })).toMatchObject({ siteId: SITE_ID, assetId: ASSET_ID });
  });

  it.each([
    { status: 400, text: 'siteId must be a UUID' },
    { status: 404, text: 'Site was not found' },
    { status: 409, text: 'The request changed' },
    { status: 499, text: 'Closed' },
  ])('#443 TC2 a failure of status $status gives the right text', ({ status, text }) => {
    expect(readSendFailure(new ApiRequestError(text, status))).toBe(text);
  });

  it.each([{ status: 500 }, { status: 502 }])('#443 TC2 a failure of status $status gives the right text', ({ status }) => {
    expect(readSendFailure(new ApiRequestError('An unexpected error occurred', status))).toBe(GENERAL_TEXT);
  });

  it('#443 TC2 a request without an answer gives the general text', () => {
    expect(readSendFailure(new TypeError('Failed to fetch'))).toBe(GENERAL_TEXT);
  });

  it.each([
    { case: 'two sites', answer: { success: true, data: [{ id: 'a', name: 'Plant A' }, { id: 'b', name: 'Plant B' }] }, names: ['Plant A', 'Plant B'] },
    { case: 'no sites', answer: { success: true, data: [] }, names: [] },
  ])('#443 TC3 sites are read from the answer: $case', ({ answer, names }) => {
    expect(readSites(answer).map((site) => site.name)).toEqual(names);
  });

  it.each([
    { case: 'no list', answer: { success: true, data: null } },
    { case: 'no content', answer: undefined },
  ])('#443 TC3 sites are read from the answer: $case is an error', ({ answer }) => {
    expect(() => readSites(answer)).toThrow('The answer has no list of sites');
  });
});
