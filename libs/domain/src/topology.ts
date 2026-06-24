import { JsonObject, TenantScoped } from './interfaces';

/**
 * Operational Topology — the physical/operational hierarchy a tenant operates.
 *
 *   Enterprise (Tenant)
 *    → Site
 *      → Plant / Hospital     (typed campus)
 *        → Building
 *          → Line / Ward / Unit   (operational sub-area)
 *            → Zone               (room / bay / OR / production cell)
 *              → Asset
 *
 * Manufacturing tenants typically use Site → Plant → Line → Zone.
 * Hospital tenants typically use Site → Hospital → Building → Ward → Zone.
 * Multi-campus enterprises add an Enterprise node above all Sites.
 *
 * The hierarchy is intentionally permissive: any node may be the parent of
 * any other node *of a deeper level*. We do NOT enforce that every level must
 * be present — a small factory can have just Site → Asset and skip the
 * intermediate levels. Manufacturing tenants without topology continue to use
 * the existing flat `Site` model; this is purely additive.
 */
export enum TopologyNodeType {
  Enterprise = 'enterprise',
  Site = 'site',
  PlantHospital = 'plant_hospital',
  Building = 'building',
  LineWardUnit = 'line_ward_unit',
  Zone = 'zone',
}

/**
 * Depth ordering of node types. Used by the engine to validate that a child's
 * type is strictly deeper than its parent's. Two types at the same depth are
 * never in a parent/child relationship.
 */
export const TOPOLOGY_NODE_DEPTH: Record<TopologyNodeType, number> = {
  [TopologyNodeType.Enterprise]: 0,
  [TopologyNodeType.Site]: 1,
  [TopologyNodeType.PlantHospital]: 2,
  [TopologyNodeType.Building]: 3,
  [TopologyNodeType.LineWardUnit]: 4,
  [TopologyNodeType.Zone]: 5,
};

export interface TopologyNode extends TenantScoped {
  id: string;
  parentId?: string | null;
  nodeType: TopologyNodeType;
  name: string;
  /** Tenant-unique short code, e.g. "B-2-ICU-3". Used in QR/NFC labels and reports. */
  code: string;
  /**
   * Materialised path of ancestor ids, "/" delimited, INCLUDING this node.
   * e.g. `/site-1/hosp-2/bldg-3/ward-icu/zone-room-501`. Indexed for fast
   * subtree queries (`materialized_path LIKE '/site-1/%'`).
   */
  materializedPath: string;
  /** Free-form per-node attributes (manager, contact, area sqm, bed count, etc.). */
  attributes: JsonObject;
  isActive: boolean;
  /** GPS centroid for the node if known (for site/building level mostly). */
  latitude?: number | null;
  longitude?: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TopologyNodeRepository {
  findById(tenantId: string, id: string): Promise<TopologyNode | null>;
  findByCode(tenantId: string, code: string): Promise<TopologyNode | null>;
  findChildren(tenantId: string, parentId: string | null): Promise<TopologyNode[]>;
  /** Returns ancestors in root-first order (Enterprise → Site → ...). */
  findAncestors(tenantId: string, nodeId: string): Promise<TopologyNode[]>;
  /** Returns every node under (and including) the given root node. */
  findSubtree(tenantId: string, rootId: string): Promise<TopologyNode[]>;
  findByType(tenantId: string, type: TopologyNodeType): Promise<TopologyNode[]>;
  /** Returns the Zone (deepest topology node) that directly contains the asset, if any. */
  findContainingAsset(tenantId: string, assetId: string): Promise<TopologyNode | null>;
  save(node: TopologyNode): Promise<TopologyNode>;
  softDelete(tenantId: string, id: string): Promise<void>;
}

export const TOPOLOGY_NODE_REPOSITORY = 'TOPOLOGY_NODE_REPOSITORY';

// ============================================================
// Pure engine helpers — no IO, framework-free
// ============================================================

/**
 * Validates that a proposed parent/child pair is hierarchically legal.
 * Returns `null` if valid, otherwise an error message.
 */
export function validateTopologyParentage(
  parentType: TopologyNodeType | null,
  childType: TopologyNodeType,
): string | null {
  if (parentType === null) {
    // Root nodes must be Enterprise or Site (a Site without an Enterprise is allowed
    // for single-site tenants).
    if (childType !== TopologyNodeType.Enterprise && childType !== TopologyNodeType.Site) {
      return `Root topology node must be Enterprise or Site; got ${childType}`;
    }
    return null;
  }

  const parentDepth = TOPOLOGY_NODE_DEPTH[parentType];
  const childDepth = TOPOLOGY_NODE_DEPTH[childType];
  if (childDepth <= parentDepth) {
    return `Child node type ${childType} (depth ${childDepth}) must be deeper than parent ${parentType} (depth ${parentDepth})`;
  }
  return null;
}

/**
 * Computes the materialized path for a child given its parent's path.
 * The parent's path is empty for root nodes.
 */
export function buildMaterializedPath(parentPath: string | null, childId: string): string {
  const base = parentPath ?? '';
  return `${base}/${childId}`;
}

/**
 * Returns true if `descendantPath` is at or below `ancestorPath` in the tree.
 * Used for fast subtree containment without DB hits.
 */
export function isDescendantPath(descendantPath: string, ancestorPath: string): boolean {
  if (!ancestorPath) return true; // empty ancestor matches everything
  if (descendantPath === ancestorPath) return true;
  return descendantPath.startsWith(ancestorPath + '/');
}
