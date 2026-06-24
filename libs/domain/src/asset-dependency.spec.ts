import {
  AssetDependency,
  AssetDependencyCriticality,
  AssetDependencyType,
  computeDownstreamImpact,
  findUpstreamRisks,
  validateAssetDependency,
} from './asset-dependency';

function edge(
  source: string,
  dependent: string,
  type: AssetDependencyType = AssetDependencyType.Cooling,
  criticality: AssetDependencyCriticality = AssetDependencyCriticality.Hard,
): AssetDependency {
  return {
    id: `${source}->${dependent}`,
    tenantId: 't1',
    sourceAssetId: source,
    dependentAssetId: dependent,
    dependencyType: type,
    criticality,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('asset dependency engine', () => {
  describe('validateAssetDependency', () => {
    it('rejects self-loops', () => {
      expect(validateAssetDependency('asset-1', 'asset-1')).toMatch(/cannot depend on itself/);
    });
    it('rejects empty ids', () => {
      expect(validateAssetDependency('', 'asset-2')).toMatch(/required/);
      expect(validateAssetDependency('asset-1', '')).toMatch(/required/);
    });
    it('accepts valid pair', () => {
      expect(validateAssetDependency('chiller-1', 'mri-1')).toBeNull();
    });
  });

  describe('computeDownstreamImpact', () => {
    // Hospital cascade: Chiller → OT-Humidity → MRI → 4 Surgeries
    const hospitalEdges: AssetDependency[] = [
      edge('chiller-1', 'ot-humidity-1', AssetDependencyType.Cooling, AssetDependencyCriticality.Hard),
      edge('ot-humidity-1', 'mri-1', AssetDependencyType.Cooling, AssetDependencyCriticality.Hard),
      edge('mri-1', 'surgery-1', AssetDependencyType.Process, AssetDependencyCriticality.Hard),
      edge('mri-1', 'surgery-2', AssetDependencyType.Process, AssetDependencyCriticality.Hard),
      edge('mri-1', 'surgery-3', AssetDependencyType.Process, AssetDependencyCriticality.Soft),
      edge('mri-1', 'surgery-4', AssetDependencyType.Process, AssetDependencyCriticality.Hard),
      // Independent equipment unrelated to the chiller
      edge('compressor-2', 'production-line-A', AssetDependencyType.Air),
    ];

    it('returns empty for an asset with no downstream', () => {
      const result = computeDownstreamImpact('surgery-1', hospitalEdges);
      expect(result.nodes).toEqual([]);
      expect(result.hardCascadeAssetIds).toEqual([]);
    });

    it('cascades the chiller failure through OT to MRI and surgeries', () => {
      const result = computeDownstreamImpact('chiller-1', hospitalEdges);
      const affectedIds = result.nodes.map((n) => n.assetId).sort();
      expect(affectedIds).toEqual([
        'mri-1',
        'ot-humidity-1',
        'surgery-1',
        'surgery-2',
        'surgery-3',
        'surgery-4',
      ]);
    });

    it('marks Hard-only paths as hardCascade and excludes Soft paths', () => {
      const result = computeDownstreamImpact('chiller-1', hospitalEdges);
      // surgery-3 is reached via a Soft edge from MRI → should NOT be hardCascade
      // surgery-1/2/4 are reached via all-Hard edges → SHOULD be hardCascade
      expect(result.hardCascadeAssetIds).toEqual(
        expect.arrayContaining(['ot-humidity-1', 'mri-1', 'surgery-1', 'surgery-2', 'surgery-4']),
      );
      expect(result.hardCascadeAssetIds).not.toContain('surgery-3');
    });

    it('records the path via which each downstream asset is reached', () => {
      const result = computeDownstreamImpact('chiller-1', hospitalEdges);
      const mri = result.nodes.find((n) => n.assetId === 'mri-1')!;
      expect(mri.depth).toBe(2);
      expect(mri.via).toHaveLength(2);
      expect(mri.via[0].sourceAssetId).toBe('chiller-1');
      expect(mri.via[1].sourceAssetId).toBe('ot-humidity-1');
    });

    it('does not bleed across unrelated subgraphs', () => {
      const result = computeDownstreamImpact('chiller-1', hospitalEdges);
      expect(result.nodes.find((n) => n.assetId === 'production-line-A')).toBeUndefined();
    });

    it('respects maxDepth bound', () => {
      const result = computeDownstreamImpact('chiller-1', hospitalEdges, { maxDepth: 1 });
      // depth=1 only reaches OT humidity, not MRI or surgeries
      expect(result.nodes.map((n) => n.assetId)).toEqual(['ot-humidity-1']);
    });
  });

  describe('findUpstreamRisks', () => {
    const edges: AssetDependency[] = [
      edge('chiller-1', 'ot-humidity-1'),
      edge('ot-humidity-1', 'mri-1'),
      edge('chiller-2', 'mri-1'),  // MRI also depends on a backup chiller circuit
    ];

    it('finds all upstream contributors to an asset', () => {
      const result = findUpstreamRisks('mri-1', edges);
      const ancestorIds = result.nodes.map((n) => n.assetId).sort();
      expect(ancestorIds).toEqual(['chiller-1', 'chiller-2', 'ot-humidity-1']);
    });

    it('returns empty for an asset with no upstream', () => {
      const result = findUpstreamRisks('chiller-1', edges);
      expect(result.nodes).toEqual([]);
    });
  });

  describe('cycle detection', () => {
    it('does not loop on a cycle and marks cycleDetected=true', () => {
      const cyclic: AssetDependency[] = [
        edge('a', 'b'),
        edge('b', 'c'),
        edge('c', 'a'),
      ];
      const result = computeDownstreamImpact('a', cyclic);
      // a is not in nodes (origin excluded); b and c are reached exactly once each
      expect(result.nodes.map((n) => n.assetId).sort()).toEqual(['b', 'c']);
      expect(result.cycleDetected).toBe(true);
    });
  });
});
