import type { WorkOrder } from '@aiopsxpert/domain';
import { readAnswer } from './calibration-schedule-form';
import { loadChoices, type Choice } from './create-work-order-form';

export interface WorkOrderRow extends Pick<WorkOrder, 'id' | 'type' | 'priority' | 'status'> {
  title: string;
  /** Absent when the site is not among those the user may see. */
  siteName?: string;
}

/** The API sends a list inside `data`, although the client types the answer as the list itself. */
type ListAnswer<Item> = Item[] & { data?: Item[] };

export function toWorkOrderRows(workOrders: WorkOrder[], sites: Choice[]): WorkOrderRow[] {
  const siteNames = new Map(sites.map((site) => [site.id, site.name]));
  return workOrders.map(({ id, title, type, priority, status, siteId }) => ({
    id,
    title: title || `Work Order #${id.slice(0, 8)}`,
    type,
    priority,
    status,
    siteName: siteNames.get(siteId),
  }));
}

/** Fails when the work orders cannot be read. Without the sites, the rows come without a site name. */
export async function loadWorkOrderRows(
  workOrderRequest: Promise<ListAnswer<WorkOrder>>,
  siteRequest: Promise<ListAnswer<Choice>>,
): Promise<WorkOrderRow[]> {
  const [answer, sites] = await Promise.all([workOrderRequest, loadChoices(siteRequest)]);
  const workOrders = readAnswer(answer);
  if (!workOrders) throw new Error('The answer has no work orders');
  return toWorkOrderRows(workOrders, sites.options);
}
