import { describe, expect, it } from 'vitest';
import { WorkOrderPriority, type Incident } from '@aiopsxpert/domain';
import {
  acknowledge,
  computeTimeToContain,
  computeTimeToResolve,
  contain,
  createIncident,
  dispatch,
  IncidentTransitionError,
  resolve,
  review,
} from './incident.engine';

describe('Incident command engine', () => {
  const t0 = new Date('2026-05-23T10:00:00.000Z');

  function baseIncident(overrides: Partial<Incident> = {}): Incident {
    return {
      id: 'incident_1',
      tenantId: 'tenant_1',
      title: 'Ventilator outage',
      status: 'triggered',
      priority: WorkOrderPriority.Critical,
      affectedAssetIds: ['asset_vent_1'],
      linkedWorkOrderIds: ['wo_1'],
      stakeholderIds: ['user_supervisor_1'],
      triggeredAt: t0,
      createdAt: t0,
      updatedAt: t0,
      ...overrides,
    };
  }

  it('creates a triggered incident with deterministic timestamps', () => {
    const incident = createIncident({
      id: 'incident_new',
      tenantId: 'tenant_1',
      title: 'ICU oxygen pressure drop',
      priority: WorkOrderPriority.High,
      affectedAssetIds: ['asset_o2_1'],
      linkedWorkOrderIds: [],
      stakeholderIds: ['user_facility_head'],
      now: t0,
    });

    expect(incident.status).toBe('triggered');
    expect(incident.triggeredAt).toBe(t0);
    expect(incident.updatedAt).toBe(t0);
  });

  it('moves through the incident command lifecycle in order', () => {
    const acknowledged = acknowledge(baseIncident(), 'user_bmet_1', new Date('2026-05-23T10:05:00.000Z'));
    const dispatched = dispatch(acknowledged, 'user_htm_lead_1', new Date('2026-05-23T10:10:00.000Z'));
    const contained = contain(dispatched, new Date('2026-05-23T10:25:00.000Z'));
    const resolved = resolve(contained, 'user_bmet_1', 'Spare battery replaced', new Date('2026-05-23T11:00:00.000Z'));
    const reviewed = review(resolved, 'user_facility_head', 'Closeout accepted', new Date('2026-05-23T12:00:00.000Z'));

    expect(reviewed.status).toBe('reviewed');
    expect(reviewed.commanderId).toBe('user_htm_lead_1');
    expect(computeTimeToContain(reviewed)).toBe(25);
    expect(computeTimeToResolve(reviewed)).toBe(60);
  });

  it('rejects skipped lifecycle transitions', () => {
    expect(() => resolve(baseIncident(), 'user_bmet_1', 'Skipped containment', t0)).toThrow(IncidentTransitionError);
  });
});
