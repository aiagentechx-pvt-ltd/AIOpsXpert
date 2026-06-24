import {
  TOPOLOGY_NODE_DEPTH,
  TopologyNodeType,
  buildMaterializedPath,
  isDescendantPath,
  validateTopologyParentage,
} from './topology';

describe('topology helpers', () => {
  describe('validateTopologyParentage', () => {
    it('allows root Enterprise', () => {
      expect(validateTopologyParentage(null, TopologyNodeType.Enterprise)).toBeNull();
    });
    it('allows root Site (single-site tenant)', () => {
      expect(validateTopologyParentage(null, TopologyNodeType.Site)).toBeNull();
    });
    it('rejects root Building (must have a parent)', () => {
      const err = validateTopologyParentage(null, TopologyNodeType.Building);
      expect(err).toMatch(/Root topology node must be Enterprise or Site/);
    });
    it('allows Site under Enterprise', () => {
      expect(validateTopologyParentage(TopologyNodeType.Enterprise, TopologyNodeType.Site)).toBeNull();
    });
    it('allows Zone under Ward', () => {
      expect(validateTopologyParentage(TopologyNodeType.LineWardUnit, TopologyNodeType.Zone)).toBeNull();
    });
    it('rejects Building under Zone (cannot go shallower)', () => {
      const err = validateTopologyParentage(TopologyNodeType.Zone, TopologyNodeType.Building);
      expect(err).toMatch(/must be deeper than parent/);
    });
    it('rejects same-level pairing (Zone under Zone)', () => {
      const err = validateTopologyParentage(TopologyNodeType.Zone, TopologyNodeType.Zone);
      expect(err).toMatch(/must be deeper than parent/);
    });
    it('allows skipping intermediate levels (Zone directly under Site)', () => {
      // Small factory: Site → Zone is legal even though Building/Line are skipped.
      expect(validateTopologyParentage(TopologyNodeType.Site, TopologyNodeType.Zone)).toBeNull();
    });
  });

  describe('buildMaterializedPath', () => {
    it('builds a root path', () => {
      expect(buildMaterializedPath(null, 'site-1')).toBe('/site-1');
    });
    it('appends to an existing parent path', () => {
      expect(buildMaterializedPath('/site-1', 'bldg-2')).toBe('/site-1/bldg-2');
    });
    it('handles deep nesting', () => {
      expect(buildMaterializedPath('/site-1/bldg-2/ward-icu', 'zone-501')).toBe(
        '/site-1/bldg-2/ward-icu/zone-501',
      );
    });
  });

  describe('isDescendantPath', () => {
    it('reflexive: a path is its own descendant', () => {
      expect(isDescendantPath('/site-1', '/site-1')).toBe(true);
    });
    it('child of root', () => {
      expect(isDescendantPath('/site-1/bldg-2', '/site-1')).toBe(true);
    });
    it('grandchild', () => {
      expect(isDescendantPath('/site-1/bldg-2/zone-3', '/site-1')).toBe(true);
    });
    it('sibling is not a descendant', () => {
      expect(isDescendantPath('/site-1/bldg-3', '/site-1/bldg-2')).toBe(false);
    });
    it('different root is not a descendant', () => {
      expect(isDescendantPath('/site-2/bldg-2', '/site-1')).toBe(false);
    });
    it('prefix-only-but-not-path-boundary is not a descendant', () => {
      // "/site-12" must NOT match ancestor "/site-1"
      expect(isDescendantPath('/site-12', '/site-1')).toBe(false);
    });
  });

  describe('TOPOLOGY_NODE_DEPTH', () => {
    it('enforces strictly increasing depth', () => {
      const order = [
        TopologyNodeType.Enterprise,
        TopologyNodeType.Site,
        TopologyNodeType.PlantHospital,
        TopologyNodeType.Building,
        TopologyNodeType.LineWardUnit,
        TopologyNodeType.Zone,
      ];
      for (let i = 1; i < order.length; i++) {
        expect(TOPOLOGY_NODE_DEPTH[order[i]]).toBeGreaterThan(TOPOLOGY_NODE_DEPTH[order[i - 1]]);
      }
    });
  });
});
