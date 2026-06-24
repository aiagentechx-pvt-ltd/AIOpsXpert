import { TravelLog } from './interfaces';

export const TRAVEL_LOG_REPOSITORY = 'TRAVEL_LOG_REPOSITORY';

export interface TravelLogRepository {
  save(log: TravelLog): Promise<TravelLog>;
  findByWorkOrder(tenantId: string, workOrderId: string): Promise<TravelLog[]>;
  findByUser(tenantId: string, userId: string, from?: Date, to?: Date): Promise<TravelLog[]>;
}
