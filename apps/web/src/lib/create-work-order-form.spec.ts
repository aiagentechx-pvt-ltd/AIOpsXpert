import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import { WorkOrderPriority, WorkOrderType } from '@aiopsxpert/domain';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';
import {
  EMPTY_WORK_ORDER_FORM,
  loadChoices,
  missingFields,
  readRefusal,
  toCreateWorkOrderRequest,
} from './create-work-order-form';

const filledForm = {
  title: ' Belt snapped ',
  description: 'Line 2 stands still',
  type: WorkOrderType.Breakdown,
  siteId: 'site-1',
  priority: WorkOrderPriority.High,
  assetId: 'asset-1',
};

describe('Create work order form', () => {
  it('#311 TC1 the request carries the type, the site and the asset list', () => {
    expect(toCreateWorkOrderRequest(filledForm)).toEqual({
      title: 'Belt snapped',
      description: 'Line 2 stands still',
      type: 'breakdown',
      siteId: 'site-1',
      priority: 'high',
      assetIds: ['asset-1'],
    });
  });

  it('#311 TC2 no asset means no asset list', () => {
    expect(toCreateWorkOrderRequest({ ...filledForm, assetId: '' }).assetIds).toBeUndefined();
  });

  it.each([
    { field: 'title', form: { ...filledForm, title: '  ' } },
    { field: 'type', form: { ...filledForm, type: undefined } },
    { field: 'siteId', form: { ...filledForm, siteId: '' } },
  ])('#311 TC3 a missing field is named: $field', ({ field, form }) => {
    expect(missingFields(form)).toEqual([field]);
  });

  it('#311 an empty form misses all three, a filled form none', () => {
    expect(missingFields(EMPTY_WORK_ORDER_FORM)).toEqual(['title', 'type', 'siteId']);
    expect(missingFields(filledForm)).toEqual([]);
  });

  it.each(Object.entries({ bn, en, es, fr, hi, si, te }).map(([language, texts]) => ({ language, texts })))(
    '#311 TC4 every text of the form exists in language $language',
    ({ texts }) => {
      expect(Object.keys(texts.workOrderForm).sort()).toEqual(Object.keys(en.workOrderForm).sort());
      expect(Object.keys(texts.workOrderForm.types).sort()).toEqual(Object.values(WorkOrderType).sort());
    },
  );

  it('#311 the choices are read from the data of the answer', async () => {
    const pune = { id: 'site-1', name: 'Pune' };
    const answer = Object.assign([], { data: [pune] });

    await expect(loadChoices(Promise.resolve(answer))).resolves.toEqual({ state: 'ready', options: [pune] });
  });

  it.each([
    { cause: 'a failed request', request: () => Promise.reject(new Error('Failed to fetch')) },
    { cause: 'an answer without data', request: () => Promise.resolve([]) },
  ])('#311 choices that cannot be loaded are told apart from an empty list: $cause', async ({ request }) => {
    await expect(loadChoices(request())).resolves.toEqual({ state: 'failed', options: [] });
  });

  it('#311 a tenant without sites gives an empty list', async () => {
    const answer = Object.assign([], { data: [] });

    await expect(loadChoices(Promise.resolve(answer))).resolves.toEqual({ state: 'ready', options: [] });
  });

  it("#311 only a refusal shows the API's message", () => {
    expect(readRefusal(new ApiRequestError('siteId should not be empty', 400))).toBe('siteId should not be empty');
    expect(readRefusal(new ApiRequestError('An unexpected error occurred', 500))).toBeNull();
    expect(readRefusal(new TypeError('Failed to fetch'))).toBeNull();
  });
});
