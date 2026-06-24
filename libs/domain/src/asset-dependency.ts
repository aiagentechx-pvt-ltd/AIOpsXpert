import { TenantScoped } from './interfaces';

/**
 * Asset Dependency Graph — captures the *interconnected operational systems*
 * relationships that turn a CMMS into operational intelligence:
 *
 *   Chiller failure → OT humidity excursion → MRI shutdown → 4 surgeries postponed
 *   Compressor failure → packaging line stop → cold storage warm-up → product loss
 *
 * Most CMMS treat assets as isolated. This graph lets the platform reason about
 * **cascade impact** (downstream effects of a failure) and **root-cause search**
 * (upstream contributors to an anomaly). It is the substrate for the Phase 4b
 * Incident Command Layer, the Phase 7 multi-dimensional risk engine, and the
 * Phase 6 AI Action+Approval explanations.
 *
 * Storage is a relational edge table (`asset_dependency`), not a graph DB. For
 * the volume we operate at (≤100k assets per tenant) Postgres + composite
 * indexes + this in-memory BFS engine beat graph-DB ops cost by an order of
 * magnitude. The cascade engine stays pure and framework-free.
 */
export enum AssetDependencyType {
  Power = 'power',
  Cooling = 'cooling',
  Air = 'air',
  Water = 'water',
  Gas = 'gas',
  Data = 'data',
  Process = 'process',
  SharedSla = 'shared_sla',
}

export enum AssetDependencyCriticality {
  /** Source failure unconditionally takes the dependent offline. */
  Hard = 'hard',
  /** Source failure degrades the dependent but does not stop it. */
  Soft = 'soft',
}

export interface AssetDependency extends TenantScoped {
  id: string;
  sourceAssetId: string;
  dependentAssetId: string;
  dependencyType: AssetDependencyType;
  criticality: AssetDependencyCriticality;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssetDependencyRepository {
  findById(tenantId: string, id: string): Promise<AssetDependency | null>;
  /** Edges where this asset is the *source* (i.e. its failure affects others). */
  findOutgoing(tenantId: string, sourceAssetId: string): Promise<AssetDependency[]>;
  /** Edges where this asset is the *dependent* (i.e. its operation depends on these). */
  findIncoming(tenantId: string, dependentAssetId: string): Promise<AssetDependency[]>;
  /** Load the full graph for a tenant — bounded set; cache for cascade computation. */
  findAllByTenant(tenantId: string): Promise<AssetDependency[]>;
  save(dep: AssetDependency): Promise<AssetDependency>;
  softDelete(tenantId: string, id: string): Promise<void>;
}

export const ASSET_DEPENDENCY_REPOSITORY = 'ASSET_DEPENDENCY_REPOSITORY';

// ============================================================
// Cascade engine — pure functions, framework-free, IO-free.
// Take pre-loaded edges and compute impact graphs in memory.
// ============================================================

/** One node in the impact graph. */
export interface AssetImpactNode {
  assetId: string;
  depth: number;
  /** Path of edges from the origin to this node. */
  via: Array<{
    sourceAssetId: string;
    dependentAssetId: string;
    dependencyType: AssetDependencyType;
    criticality: AssetDependencyCriticality;
  }>;
  /** True if every edge in `via` is Hard — guarantees this asset goes offline. */
  hardCascade: boolean;
}

export interface AssetImpactGraph {
  originAssetId: string;
  direction: 'downstream' | 'upstream';
  nodes: AssetImpactNode[];
  /** Subset of nodes whose `hardCascade === true`. The "critical path." */
  hardCascadeAssetIds: string[];
  /** Maximum depth reached. */
  maxDepth: number;
  /** True if the engine detected a cycle and bailed early. */
  cycleDetected: boolean;
}

/**
 * Compute the set of assets affected when `originAssetId` fails.
 * BFS over the dependency graph following Source → Dependent edges.
 * Caller supplies pre-loaded `edges` (typically `findAllByTenant`).
 */
export function computeDownstreamImpact(
  originAssetId: string,
  edges: ReadonlyArray<AssetDependency>,
  options: { maxDepth?: number } = {},
): AssetImpactGraph {
  return traverse(originAssetId, edges, 'downstream', options.maxDepth ?? 8);
}

/**
 * Compute the set of assets that could be the root cause of trouble at
 * `assetId`. BFS following Dependent ← Source edges.
 */
export function findUpstreamRisks(
  assetId: string,
  edges: ReadonlyArray<AssetDependency>,
  options: { maxDepth?: number } = {},
): AssetImpactGraph {
  return traverse(assetId, edges, 'upstream', options.maxDepth ?? 8);
}

function traverse(
  originAssetId: string,
  edges: ReadonlyArray<AssetDependency>,
  direction: 'downstream' | 'upstream',
  maxDepth: number,
): AssetImpactGraph {
  // Build adjacency list once.
  const adjacency = new Map<string, AssetDependency[]>();
  for (const edge of edges) {
    const key = direction === 'downstream' ? edge.sourceAssetId : edge.dependentAssetId;
    const list = adjacency.get(key);
    if (list) list.push(edge);
    else adjacency.set(key, [edge]);
  }

  const visited = new Set<string>([originAssetId]);
  const nodes: AssetImpactNode[] = [];
  const queue: Array<{ assetId: string; depth: number; via: AssetImpactNode['via']; hardSoFar: boolean }> = [
    { assetId: originAssetId, depth: 0, via: [], hardSoFar: true },
  ];
  let cycleDetected = false;
  let maxObservedDepth = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth > 0) {
      // Don't include the origin in the result set.
      nodes.push({
        assetId: current.assetId,
        depth: current.depth,
        via: current.via,
        hardCascade: current.hardSoFar,
      });
    }
    if (current.depth >= maxDepth) continue;

    const edgesFromHere = adjacency.get(current.assetId) ?? [];
    for (const edge of edgesFromHere) {
      const next =
        direction === 'downstream' ? edge.dependentAssetId : edge.sourceAssetId;
      if (visited.has(next)) {
        cycleDetected = cycleDetected || next === originAssetId || isAlreadyInPath(next, current.via);
        continue;
      }
      visited.add(next);
      const nextDepth = current.depth + 1;
      maxObservedDepth = Math.max(maxObservedDepth, nextDepth);
      queue.push({
        assetId: next,
        depth: nextDepth,
        via: [
          ...current.via,
          {
            sourceAssetId: edge.sourceAssetId,
            dependentAssetId: edge.dependentAssetId,
            dependencyType: edge.dependencyType,
            criticality: edge.criticality,
          },
        ],
        hardSoFar: current.hardSoFar && edge.criticality === AssetDependencyCriticality.Hard,
      });
    }
  }

  return {
    originAssetId,
    direction,
    nodes,
    hardCascadeAssetIds: nodes.filter((n) => n.hardCascade).map((n) => n.assetId),
    maxDepth: maxObservedDepth,
    cycleDetected,
  };
}

function isAlreadyInPath(assetId: string, via: AssetImpactNode['via']): boolean {
  return via.some((edge) => edge.sourceAssetId === assetId || edge.dependentAssetId === assetId);
}

/**
 * Validates a proposed edge before save. Returns `null` if legal, error message otherwise.
 * - source != dependent (no self-loops)
 * - both assetIds non-empty
 */
export function validateAssetDependency(
  sourceAssetId: string,
  dependentAssetId: string,
): string | null {
  if (!sourceAssetId || !dependentAssetId) return 'Both source and dependent assetIds are required';
  if (sourceAssetId === dependentAssetId) return 'An asset cannot depend on itself';
  return null;
}
