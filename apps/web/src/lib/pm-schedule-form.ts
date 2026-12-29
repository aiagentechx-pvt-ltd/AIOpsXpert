import type { CreatePmScheduleRequest } from '@aiopsxpert/api-contracts';
import { IntervalType, PmCategory } from '@aiopsxpert/domain';

/** What the user typed or chose. Every field is required, and empty until then. */
export interface PmScheduleForm {
  name: string;
  category: PmCategory | '';
  assetId: string;
  siteId: string;
  checklistTemplateId: string;
  /** The text of "every … days". */
  intervalDays: string;
}

export type PmScheduleField = keyof PmScheduleForm;

export const EMPTY_PM_SCHEDULE_FORM: PmScheduleForm = {
  name: '',
  category: '',
  assetId: '',
  siteId: '',
  checklistTemplateId: '',
  intervalDays: '',
};

/** Ten years. The API names no limit, but fails for a number that its database cannot hold. */
export const MAX_INTERVAL_DAYS = 3650;

const ONLY_DIGITS = /^\d+$/;

/** The fields that are empty, and the interval also when it is no whole number from 1 to `MAX_INTERVAL_DAYS`. In the order of the dialog. */
export function missingFields(form: PmScheduleForm): PmScheduleField[] {
  const missing: PmScheduleField[] = [];
  if (!form.name.trim()) missing.push('name');
  if (!form.category) missing.push('category');
  if (!form.assetId) missing.push('assetId');
  if (!form.siteId) missing.push('siteId');
  if (!form.checklistTemplateId) missing.push('checklistTemplateId');
  if (!isWholeNumberOfDays(form.intervalDays)) missing.push('intervalDays');
  return missing;
}

/** Call it for a form without missing fields: the types only cover the category. */
export function toCreatePmScheduleRequest(form: PmScheduleForm & { category: PmCategory }): CreatePmScheduleRequest {
  return {
    name: form.name.trim(),
    category: form.category,
    assetId: form.assetId,
    siteId: form.siteId,
    checklistTemplateId: form.checklistTemplateId,
    intervalType: IntervalType.Days,
    intervalValue: Number(form.intervalDays),
  };
}

function isWholeNumberOfDays(text: string): boolean {
  const digits = text.trim();
  return ONLY_DIGITS.test(digits) && Number(digits) >= 1 && Number(digits) <= MAX_INTERVAL_DAYS;
}
