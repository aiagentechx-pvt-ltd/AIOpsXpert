import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  TenantContext,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  SITE_REPOSITORY,
  SiteRepository,
  WORKFORCE_REPOSITORY,
  WorkforceRepository,
  TASK_REPOSITORY,
  TaskRepository,
  TRAVEL_LOG_REPOSITORY,
  TravelLogRepository,
  WorkOrderStatus,
  WorkerSessionStatus,
} from '@aiopsxpert/domain';

/**
 * Builds the snapshot the field-service dispatch map renders.
 *
 * Combines three sources:
 *   - Sites with geo coords for context (factory pins)
 *   - Open / in-progress work orders that need a technician (job pins)
 *   - Active worker sessions with the latest known travel-log breadcrumb (tech pins)
 *
 * Kept in a service rather than the controller so the worker availability dashboard
 * and the dispatch map can share the same shape.
 */
export interface DispatchSnapshot {
  sites: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
    geofenceRadiusMeters: number;
  }>;
  openWorkOrders: Array<{
    id: string;
    title: string;
    siteId?: string;
    siteName?: string;
    lat?: number;
    lng?: number;
    priority: string;
    status: string;
    type: string;
    assignedUserIds: string[];
  }>;
  technicians: Array<{
    userId: string;
    name: string;
    role: string;
    status: 'Available' | 'Assigned' | 'On Break' | 'Offline';
    lat?: number;
    lng?: number;
    accuracyMeters?: number;
    accuracyBand: 'high' | 'medium' | 'low' | 'poor' | 'unknown';
    lastSeenAt?: string;
    currentTaskId?: string | null;
    currentWorkOrderId?: string | null;
  }>;
}

@Injectable()
export class DispatchService {
  private readonly logger = new Logger(DispatchService.name);

  constructor(
    private readonly tenantContext: TenantContext,
    @Inject(WORK_ORDER_REPOSITORY) private readonly workOrders: WorkOrderRepository,
    @Inject(SITE_REPOSITORY) private readonly sites: SiteRepository,
    @Inject(WORKFORCE_REPOSITORY) private readonly workforce: WorkforceRepository,
    @Inject(TASK_REPOSITORY) private readonly tasks: TaskRepository,
    @Inject(TRAVEL_LOG_REPOSITORY) private readonly travelLogs: TravelLogRepository,
  ) {}

  async getSnapshot(): Promise<DispatchSnapshot> {
    const tenantId = this.tenantContext.tenantId;
    const [users, sessions, sites, openWorkOrders] = await Promise.all([
      this.workforce.listUsersByTenant(tenantId),
      this.workforce.listActiveSessions(tenantId),
      this.sites.findAll(tenantId),
      this.workOrders.listActiveWorkOrdersForDashboard?.(tenantId, 200) ?? Promise.resolve([]),
    ]);

    const sessionMap = new Map(sessions.map((s: any) => [s.userId, s]));
    const siteMap = new Map((sites as any[]).map((s) => [s.id, s]));

    const since = new Date(Date.now() - 60 * 60 * 1000);
    const breadcrumbs = await this.latestBreadcrumbs(users.map((u: any) => u.id), since);

    const technicians: DispatchSnapshot['technicians'] = users.map((user: any) => {
      const session = sessionMap.get(user.id);
      const crumb = breadcrumbs.get(user.id);
      const status: DispatchSnapshot['technicians'][number]['status'] = session
        ? (session as any).status === WorkerSessionStatus.Active
          ? (session as any).currentTaskId
            ? 'Assigned'
            : 'Available'
          : (session as any).status === WorkerSessionStatus.Break
            ? 'On Break'
            : 'Offline'
        : 'Offline';

      let accuracyBand: DispatchSnapshot['technicians'][number]['accuracyBand'] = 'unknown';
      if (crumb?.accuracy !== undefined) {
        accuracyBand = crumb.accuracy < 10 ? 'high' : crumb.accuracy < 30 ? 'medium' : crumb.accuracy < 100 ? 'low' : 'poor';
      }

      return {
        userId: user.id,
        name: user.name ?? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
        role: user.role ?? 'Technician',
        status,
        lat: crumb?.lat,
        lng: crumb?.lng,
        accuracyMeters: crumb?.accuracy,
        accuracyBand,
        lastSeenAt: crumb?.recordedAt?.toISOString(),
        currentTaskId: (session as any)?.currentTaskId ?? null,
        currentWorkOrderId: (session as any)?.currentWorkOrderId ?? null,
      };
    });

    const woRows = (openWorkOrders as any[]) ?? [];
    const woAssignments = await this.workOrderAssignments(tenantId, woRows.map((w) => w.id));

    return {
      sites: (sites as any[])
        .filter((s) => s.latitude && s.longitude)
        .map((s) => ({
          id: s.id,
          name: s.name,
          lat: s.latitude,
          lng: s.longitude,
          geofenceRadiusMeters: s.geofenceRadiusMeters ?? 100,
        })),
      openWorkOrders: woRows.map((wo) => {
        const site = wo.siteId ? siteMap.get(wo.siteId) : undefined;
        return {
          id: wo.id,
          title: wo.title,
          siteId: wo.siteId,
          siteName: site?.name,
          lat: site?.latitude,
          lng: site?.longitude,
          priority: wo.priority,
          status: wo.status,
          type: wo.type,
          assignedUserIds: woAssignments.get(wo.id) ?? [],
        };
      }),
      technicians,
    };
  }

  /**
   * Pulls the most-recent travel log entry per user from the last hour. Used for the
   * "last known position" pins on the dispatch map.
   */
  private async latestBreadcrumbs(
    userIds: string[],
    since: Date,
  ): Promise<Map<string, { lat: number; lng: number; accuracy: number; recordedAt: Date }>> {
    const result = new Map<string, { lat: number; lng: number; accuracy: number; recordedAt: Date }>();
    await Promise.all(
      userIds.map(async (userId) => {
        try {
          const logs = (await this.travelLogs.findByUser?.(this.tenantContext.tenantId, userId, since)) ?? [];
          if (logs.length === 0) return;
          const latest = logs.sort(
            (a, b) => (b.arrivedAt ?? b.startedAt ?? new Date(0)).getTime() - (a.arrivedAt ?? a.startedAt ?? new Date(0)).getTime(),
          )[0];
          const coords = latest.endCoords ?? latest.startCoords;
          if (coords) {
            result.set(userId, {
              lat: coords.lat,
              lng: coords.lng,
              accuracy: coords.accuracy ?? 100,
              recordedAt: latest.arrivedAt ?? latest.startedAt ?? new Date(),
            });
          }
        } catch (err) {
          this.logger.debug(`No travel log lookup for user ${userId}: ${err}`);
        }
      }),
    );
    return result;
  }

  /**
   * Looks up the active user assignments for each work order so the dispatch map can
   * draw lines from a tech pin to their current job(s).
   */
  private async workOrderAssignments(
    tenantId: string,
    workOrderIds: string[],
  ): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    for (const woId of workOrderIds) {
      const tasksForWo = await this.tasks.listTasksByWorkOrder(tenantId, woId);
      const assigned = new Set<string>();
      for (const task of tasksForWo) {
        const assignments = await this.tasks.listAssignmentsByTask(tenantId, task.id);
        for (const a of assignments) {
          if (a.status === 'assigned' || a.status === 'in_progress' || a.status === 'paused') {
            assigned.add(a.userId);
          }
        }
      }
      map.set(woId, Array.from(assigned));
    }
    return map;
  }
}
