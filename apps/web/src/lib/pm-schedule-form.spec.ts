import { describe, expect, it } from 'vitest';
import { PmCategory } from '@aiopsxpert/domain';
import { EMPTY_PM_SCHEDULE_FORM, missingFields, toCreatePmScheduleRequest } from './pm-schedule-form';

const filledForm = {
  name: ' Compressor inspection ',
  category: PmCategory.Mechanical,
  assetId: 'asset-1',
  siteId: 'site-1',
  checklistTemplateId: 'template-1',
  intervalDays: ' 30 ',
};

describe('Maintenance schedule form', () => {
  it('#362 TC1 the request carries every field the API requires', () => {
    expect(toCreatePmScheduleRequest(filledForm)).toEqual({
      name: 'Compressor inspection',
      category: 'mechanical',
      assetId: 'asset-1',
      siteId: 'site-1',
      checklistTemplateId: 'template-1',
      intervalType: 'days',
      intervalValue: 30,
    });
  });

  it.each(Object.keys(EMPTY_PM_SCHEDULE_FORM))('#362 TC2 a missing field is named: %s', (field) => {
    expect(missingFields(filledForm)).toEqual([]);
    expect(missingFields({ ...filledForm, [field]: '' })).toEqual([field]);
  });

  it('#362 TC2 a title of spaces is missing', () => {
    expect(missingFields({ ...filledForm, name: ' ' })).toEqual(['name']);
  });

  it('#362 TC2 an empty form names every field, in the order of the form', () => {
    expect(missingFields(EMPTY_PM_SCHEDULE_FORM)).toEqual([
      'name',
      'category',
      'assetId',
      'siteId',
      'checklistTemplateId',
      'intervalDays',
    ]);
  });

  it('#362 TC3 an interval of 1 and of 3650 is accepted', () => {
    expect(missingFields({ ...filledForm, intervalDays: '1' })).toEqual([]);
    expect(missingFields({ ...filledForm, intervalDays: '3650' })).toEqual([]);
  });

  it.each(['0', '-1', '1.5', '1e3', '1,000', 'abc', '3651'])('#362 TC3 an interval of %s is refused', (intervalDays) => {
    expect(missingFields({ ...filledForm, intervalDays })).toEqual(['intervalDays']);
  });
});
