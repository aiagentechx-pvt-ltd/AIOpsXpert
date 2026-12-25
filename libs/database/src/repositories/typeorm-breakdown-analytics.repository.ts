import { Repository, SelectQueryBuilder } from 'typeorm';
import {
  BreakdownAnalyticsRepository,
  BreakdownFact,
  BreakdownFactAsset,
  BreakdownFactAssignment,
  BreakdownFactQuery,
  BreakdownFilterOptions,
  NamedOption,
  SiteScope,
  WorkOrderPriority,
  WorkOrderStatus,
  WorkOrderType,
} from '@aiopsxpert/domain';
import { AssetCategoryEntity, AssetEntity } from '../entities/asset.entity';
import { BreakdownReasonEntity } from '../entities/breakdown-reason.entity';
import { SiteEntity } from '../entities/site.entity';
import { WoTaskAssignmentEntity, WoTaskEntity } from '../entities/task.entity';
import { WorkOrderAssetEntity, WorkOrderEntity } from '../entities/work-order.entity';
import { UserEntity } from '../entities/workforce.entity';

interface BreakdownRow {
  workOrderId: string;
  siteId: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  reportedAt: Date;
  startedAt: Date | null;
  resolvedAt: Date | null;
  breakdownReasonId: string | null;
}

type AssetRow = BreakdownFactAsset & { workOrderId: string };
type AssignmentRow = BreakdownFactAssignment & { workOrderId: string };

/**
 * Ids are `uuid` in their own table and `varchar` where another table refers to them, so joins compare them as text.
 * Lists of ids go in as one array (`= ANY`): `IN` takes one parameter for each id, and PostgreSQL allows 65,535.
 * A deleted row has `isDeleted` set and may also have `deletedAt`. TypeORM hides only rows with `deletedAt`, so queries
 * check `isDeleted` themselves. `withDeleted` stops TypeORM hiding rows, where an asset, a category or a technician that
 * was deleted later must still be shown for what refers to it. It must come before the joins it is meant for.
 */
export class TypeOrmBreakdownAnalyticsRepository implements BreakdownAnalyticsRepository {
  constructor(private readonly workOrders: Repository<WorkOrderEntity>) {}

  async listBreakdownFacts(tenantId: string, query: BreakdownFactQuery): Promise<BreakdownFact[]> {
    if (hasNoSites(query.siteScope)) return [];
    const breakdowns = await this.loadBreakdowns(tenantId, query);
    if (breakdowns.length === 0) return [];

    const workOrderIds = breakdowns.map((breakdown) => breakdown.workOrderId);
    const assets = groupByWorkOrder(await this.loadLinkedAssets(tenantId, workOrderIds));
    const assignments = groupByWorkOrder(await this.loadAssignments(tenantId, workOrderIds));

    return breakdowns.map((breakdown) => ({
      workOrderId: breakdown.workOrderId,
      siteId: breakdown.siteId,
      priority: breakdown.priority,
      status: breakdown.status,
      reportedAt: breakdown.reportedAt,
      startedAt: breakdown.startedAt ?? undefined,
      resolvedAt: breakdown.resolvedAt ?? undefined,
      breakdownReasonId: breakdown.breakdownReasonId ?? undefined,
      assets: (assets.get(breakdown.workOrderId) ?? []).map(({ assetId, assetCategoryId }) => ({ assetId, assetCategoryId })),
      assignments: (assignments.get(breakdown.workOrderId) ?? []).map(({ userId, assignedAt }) => ({ userId, assignedAt })),
    }));
  }

  async listBreakdownFilterOptions(tenantId: string, siteScope: SiteScope): Promise<BreakdownFilterOptions> {
    if (hasNoSites(siteScope)) {
      return { sites: [], assets: [], assetCategories: [], breakdownReasons: [], technicians: [] };
    }
    return {
      sites: await this.loadSiteOptions(tenantId, siteScope),
      assets: await this.loadAssetOptions(tenantId, siteScope),
      assetCategories: await this.loadAssetCategoryOptions(tenantId, siteScope),
      breakdownReasons: await this.loadBreakdownReasonOptions(tenantId),
      technicians: await this.loadTechnicianOptions(tenantId, siteScope),
    };
  }

  private async loadBreakdowns(tenantId: string, query: BreakdownFactQuery): Promise<BreakdownRow[]> {
    const breakdowns = this.workOrders
      .createQueryBuilder('breakdown')
      .select('breakdown.id', 'workOrderId')
      .addSelect('breakdown.siteId', 'siteId')
      .addSelect('breakdown.priority', 'priority')
      .addSelect('breakdown.status', 'status')
      // `created_at` holds UTC without saying so. Left as it is, the driver would read it in the zone of the Node process.
      .addSelect("breakdown.createdAt AT TIME ZONE 'UTC'", 'reportedAt')
      .addSelect('breakdown.startedAt', 'startedAt')
      .addSelect('breakdown.completedAt', 'resolvedAt')
      .addSelect('breakdown.breakdownReasonId', 'breakdownReasonId')
      .where('breakdown.tenantId = :tenantId', { tenantId })
      .andWhere('breakdown.type = :type', { type: WorkOrderType.Breakdown })
      .andWhere('breakdown.isDeleted = false')
      // The bounds are converted, not the column: a converted column cannot use the index on it.
      .andWhere("breakdown.createdAt >= (:reportedFrom::timestamptz AT TIME ZONE 'UTC')")
      .andWhere("breakdown.createdAt < (:reportedTo::timestamptz AT TIME ZONE 'UTC')")
      .setParameters({ reportedFrom: query.reportedFrom, reportedTo: query.reportedTo });
    return limitToSites(breakdowns, 'breakdown.siteId', query.siteScope).getRawMany<BreakdownRow>();
  }

  private loadLinkedAssets(tenantId: string, workOrderIds: string[]): Promise<AssetRow[]> {
    return this.workOrders.manager
      .createQueryBuilder(WorkOrderAssetEntity, 'link')
      .withDeleted()
      .innerJoin(AssetEntity, 'asset', 'CAST(asset.id AS text) = link.assetId AND asset.tenantId = :tenantId')
      .select('link.workOrderId', 'workOrderId')
      .addSelect('link.assetId', 'assetId')
      .addSelect('asset.categoryId', 'assetCategoryId')
      .where('link.tenantId = :tenantId', { tenantId })
      .andWhere('link.workOrderId = ANY(:workOrderIds)', { workOrderIds })
      .andWhere('link.isDeleted = false')
      .getRawMany<AssetRow>();
  }

  private loadAssignments(tenantId: string, workOrderIds: string[]): Promise<AssignmentRow[]> {
    return this.workOrders.manager
      .createQueryBuilder(WoTaskEntity, 'task')
      .innerJoin(
        WoTaskAssignmentEntity,
        'assignment',
        'assignment.woTaskId = CAST(task.id AS text) AND assignment.tenantId = :tenantId',
      )
      .select('task.workOrderId', 'workOrderId')
      .addSelect('assignment.userId', 'userId')
      .addSelect('assignment.assignedAt', 'assignedAt')
      .where('task.tenantId = :tenantId', { tenantId })
      .andWhere('task.workOrderId = ANY(:workOrderIds)', { workOrderIds })
      .andWhere('task.isDeleted = false')
      .andWhere('assignment.isDeleted = false')
      .getRawMany<AssignmentRow>();
  }

  private loadSiteOptions(tenantId: string, siteScope: SiteScope): Promise<NamedOption[]> {
    const sites = this.workOrders.manager
      .createQueryBuilder(SiteEntity, 'site')
      .where('site.tenantId = :tenantId', { tenantId })
      .andWhere('site.isDeleted = false');
    return listNamedOptions(limitToSites(sites, 'CAST(site.id AS text)', siteScope));
  }

  private loadAssetOptions(tenantId: string, siteScope: SiteScope): Promise<NamedOption[]> {
    const assets = this.workOrders.manager
      .createQueryBuilder(AssetEntity, 'asset')
      .where('asset.tenantId = :tenantId', { tenantId })
      .andWhere('asset.isDeleted = false');
    return listNamedOptions(limitToSites(assets, 'asset.siteId', siteScope));
  }

  /** Only the categories that a live asset in scope uses. */
  private loadAssetCategoryOptions(tenantId: string, siteScope: SiteScope): Promise<NamedOption[]> {
    const categories = this.workOrders.manager
      .createQueryBuilder(AssetCategoryEntity, 'category')
      .withDeleted()
      .innerJoin(AssetEntity, 'asset', 'asset.categoryId = CAST(category.id AS text) AND asset.tenantId = :tenantId')
      .where('category.tenantId = :tenantId', { tenantId })
      .andWhere('asset.isDeleted = false');
    return listNamedOptions(limitToSites(categories, 'asset.siteId', siteScope));
  }

  private loadBreakdownReasonOptions(tenantId: string): Promise<NamedOption[]> {
    const reasons = this.workOrders.manager
      .createQueryBuilder(BreakdownReasonEntity, 'reason')
      .where('reason.tenantId = :tenantId', { tenantId })
      .andWhere('reason.isDeleted = false');
    return listNamedOptions(reasons);
  }

  /** Everyone assigned to a live breakdown in scope, whatever their role. */
  private loadTechnicianOptions(tenantId: string, siteScope: SiteScope): Promise<NamedOption[]> {
    const technicians = this.workOrders.manager
      .createQueryBuilder(UserEntity, 'technician')
      .withDeleted()
      .innerJoin(
        WoTaskAssignmentEntity,
        'assignment',
        'assignment.userId = CAST(technician.id AS text) AND assignment.tenantId = :tenantId',
      )
      .innerJoin(WoTaskEntity, 'task', 'CAST(task.id AS text) = assignment.woTaskId AND task.tenantId = :tenantId')
      .innerJoin(WorkOrderEntity, 'breakdown', 'CAST(breakdown.id AS text) = task.workOrderId AND breakdown.tenantId = :tenantId')
      .where('technician.tenantId = :tenantId', { tenantId })
      .andWhere('assignment.isDeleted = false')
      .andWhere('task.isDeleted = false')
      .andWhere('breakdown.isDeleted = false')
      .andWhere('breakdown.type = :type', { type: WorkOrderType.Breakdown });
    return listNamedOptions(limitToSites(technicians, 'breakdown.siteId', siteScope));
  }
}

function hasNoSites(siteScope: SiteScope): boolean {
  return siteScope.kind === 'only' && siteScope.siteIds.length === 0;
}

function limitToSites<Entity extends object>(
  query: SelectQueryBuilder<Entity>,
  siteIdColumn: string,
  siteScope: SiteScope,
): SelectQueryBuilder<Entity> {
  if (siteScope.kind === 'all') return query;
  return query.andWhere(`${siteIdColumn} = ANY(:siteIds)`, { siteIds: siteScope.siteIds });
}

/** The id and name of the query's main table, each once, ordered by name. */
function listNamedOptions<Entity extends object>(query: SelectQueryBuilder<Entity>): Promise<NamedOption[]> {
  return query
    .select(`${query.alias}.id`, 'id')
    .addSelect(`${query.alias}.name`, 'name')
    .distinct()
    .orderBy(`${query.alias}.name`)
    .addOrderBy(`${query.alias}.id`)
    .getRawMany<NamedOption>();
}

function groupByWorkOrder<Row extends { workOrderId: string }>(rows: Row[]): Map<string, Row[]> {
  const rowsByWorkOrder = new Map<string, Row[]>();
  for (const row of rows) {
    const group = rowsByWorkOrder.get(row.workOrderId);
    if (group) group.push(row);
    else rowsByWorkOrder.set(row.workOrderId, [row]);
  }
  return rowsByWorkOrder;
}
