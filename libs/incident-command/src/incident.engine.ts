/**
 * Incident Command State Machine - pure engine, no NestJS / TypeORM.
 *
 * Transitions: triggered -> acknowledged -> dispatched -> contained -> resolved -> reviewed
 *
 * Callers load the Incident, call the transition function, persist the returned
 * Incident, then publish/audit from the application layer.
 */

import type { Incident, IncidentStatus, WorkOrderPriority } from '@aiopsxpert/domain';

export class IncidentTransitionError extends Error {
  constructor(from: IncidentStatus, to: IncidentStatus) {
    super(`Invalid incident transition: ${from} -> ${to}`);
    this.name = 'IncidentTransitionError';
  }
}

const VALID_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  triggered: ['acknowledged'],
  acknowledged: ['dispatched'],
  dispatched: ['contained'],
  contained: ['resolved'],
  resolved: ['reviewed'],
  reviewed: [],
};

function assertTransition(current: IncidentStatus, next: IncidentStatus): void {
  if (!VALID_TRANSITIONS[current].includes(next)) {
    throw new IncidentTransitionError(current, next);
  }
}

export function acknowledge(incident: Incident, userId: string, now = new Date()): Incident {
  assertTransition(incident.status, 'acknowledged');
  return { ...incident, status: 'acknowledged', acknowledgedAt: now, acknowledgedBy: userId, updatedAt: now };
}

export function dispatch(incident: Incident, commanderId: string, now = new Date()): Incident {
  assertTransition(incident.status, 'dispatched');
  return { ...incident, status: 'dispatched', commanderId, dispatchedAt: now, updatedAt: now };
}

export function contain(incident: Incident, now = new Date()): Incident {
  assertTransition(incident.status, 'contained');
  return { ...incident, status: 'contained', containedAt: now, updatedAt: now };
}

export function resolve(
  incident: Incident,
  userId: string,
  summary: string,
  now = new Date(),
): Incident {
  assertTransition(incident.status, 'resolved');
  return {
    ...incident,
    status: 'resolved',
    resolvedAt: now,
    resolvedBy: userId,
    resolutionSummary: summary,
    updatedAt: now,
  };
}

export function review(
  incident: Incident,
  userId: string,
  notes: string,
  now = new Date(),
): Incident {
  assertTransition(incident.status, 'reviewed');
  return {
    ...incident,
    status: 'reviewed',
    reviewedAt: now,
    reviewedBy: userId,
    postIncidentNotes: notes,
    updatedAt: now,
  };
}

export interface CreateIncidentInput {
  id: string;
  tenantId: string;
  title: string;
  description?: string;
  priority: WorkOrderPriority;
  affectedAssetIds: string[];
  linkedWorkOrderIds: string[];
  linkedEscalationRuleId?: string;
  stakeholderIds: string[];
  now?: Date;
}

export function createIncident(input: CreateIncidentInput): Incident {
  const now = input.now ?? new Date();
  return {
    id: input.id,
    tenantId: input.tenantId,
    title: input.title,
    description: input.description,
    status: 'triggered',
    priority: input.priority,
    affectedAssetIds: input.affectedAssetIds,
    linkedWorkOrderIds: input.linkedWorkOrderIds,
    linkedEscalationRuleId: input.linkedEscalationRuleId,
    stakeholderIds: input.stakeholderIds,
    commanderId: undefined,
    triggeredAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

export function computeTimeToContain(incident: Incident): number | undefined {
  if (!incident.containedAt) return undefined;
  return Math.round((incident.containedAt.getTime() - incident.triggeredAt.getTime()) / 60000);
}

export function computeTimeToResolve(incident: Incident): number | undefined {
  if (!incident.resolvedAt) return undefined;
  return Math.round((incident.resolvedAt.getTime() - incident.triggeredAt.getTime()) / 60000);
}
