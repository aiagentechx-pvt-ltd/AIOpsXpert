import type { OeeRecord } from '@aiopsxpert/domain';
import { ROUTES } from '../constants/routes';
import { readAnswer } from './calibration-schedule-form';

export interface OeeSummary {
  state: 'loading' | 'ready' | 'empty' | 'loadFailed';
  records: OeeRecord[];
}

/** Only a user whose menus hold the OEE page sees its figures on the dashboard. */
export function hasOeePage(menus: string[] = []): boolean {
  return menus.includes(ROUTES.OEE);
}

/** The records the API sent. When they cannot be loaded there are none, so no figure is ever made up. */
export async function loadOeeSummary(request: Promise<OeeRecord[]>): Promise<OeeSummary> {
  try {
    const records = readAnswer(await request);
    if (!records) return { state: 'loadFailed', records: [] };
    return { state: records.length > 0 ? 'ready' : 'empty', records };
  } catch {
    // The card says that the figures could not be loaded.
    return { state: 'loadFailed', records: [] };
  }
}
