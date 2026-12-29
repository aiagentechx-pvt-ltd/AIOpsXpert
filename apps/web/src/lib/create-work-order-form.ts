import { ApiRequestError } from '@aiopsxpert/api-client';
import type { CreateWorkOrderRequest } from '@aiopsxpert/api-contracts';
import { WorkOrderPriority, type WorkOrderType } from '@aiopsxpert/domain';

export interface WorkOrderForm {
  title: string;
  description: string;
  /** Absent until the user chooses one. */
  type?: WorkOrderType;
  /** Empty until the user chooses one. */
  siteId: string;
  priority: WorkOrderPriority;
  /** Empty when the work order is about no specific asset. */
  assetId: string;
}

export type RequiredField = 'title' | 'type' | 'siteId';

export const EMPTY_WORK_ORDER_FORM: WorkOrderForm = {
  title: '',
  description: '',
  siteId: '',
  priority: WorkOrderPriority.Medium,
  assetId: '',
};

export interface Choice {
  id: string;
  name: string;
}

/** The records a form offers, such as sites or assets. */
export interface Choices<Option extends Choice = Choice> {
  state: 'loading' | 'ready' | 'failed';
  options: Option[];
}

export const LOADING_CHOICES: Choices<never> = { state: 'loading', options: [] };

export function missingFields(form: WorkOrderForm): RequiredField[] {
  const missing: RequiredField[] = [];
  if (!form.title.trim()) missing.push('title');
  if (!form.type) missing.push('type');
  if (!form.siteId) missing.push('siteId');
  return missing;
}

export function toCreateWorkOrderRequest(form: WorkOrderForm & { type: WorkOrderType }): CreateWorkOrderRequest {
  return {
    title: form.title.trim(),
    description: form.description,
    type: form.type,
    siteId: form.siteId,
    priority: form.priority,
    assetIds: form.assetId ? [form.assetId] : undefined,
  };
}

/** The API sends a list inside `data`, although the client types the answer as the list itself. */
export async function loadChoices<Option extends Choice>(
  request: Promise<Option[] & { data?: Option[] }>,
): Promise<Choices<Option>> {
  try {
    const { data } = await request;
    return data ? { state: 'ready', options: data } : { state: 'failed', options: [] };
  } catch {
    // The caller says so: the dialog at the select, the list with "Site unknown".
    return { state: 'failed', options: [] };
  }
}

/** The API's message when it refused the request; `null` when the record may have been saved all the same. */
export function readRefusal(error: unknown): string | null {
  return error instanceof ApiRequestError && error.status < 500 ? error.message : null;
}
