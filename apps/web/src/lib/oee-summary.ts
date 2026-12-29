import type { OeeRecord } from '@aiopsxpert/domain';
import { readAnswer } from './calibration-schedule-form';

export interface OeeSummary {
  state: 'loading' | 'ready' | 'loadFailed';
  records: OeeRecord[];
}

/** The records the API sent. When they cannot be loaded there are none, so no figure is ever made up. */
export async function loadOeeSummary(request: Promise<OeeRecord[]>): Promise<OeeSummary> {
  try {
    const records = readAnswer(await request);
    return records ? { state: 'ready', records } : { state: 'loadFailed', records: [] };
  } catch {
    // The card says that the figures could not be loaded.
    return { state: 'loadFailed', records: [] };
  }
}
