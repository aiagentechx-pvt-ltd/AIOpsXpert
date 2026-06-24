export class ProcessWorkflowError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'ProcessWorkflowError';
  }
}

export class DefinitionFrozenError extends ProcessWorkflowError {
  constructor(versionId: string) {
    super(`Definition version ${versionId} is frozen and cannot be mutated`, 'DEFINITION_FROZEN');
  }
}

export class StageNotFoundError extends ProcessWorkflowError {
  constructor(stageId: string) {
    super(`Stage ${stageId} not found in definition`, 'STAGE_NOT_FOUND');
  }
}

export class GateNotFoundError extends ProcessWorkflowError {
  constructor(gateId: string, stageId: string) {
    super(`Gate ${gateId} not found in stage ${stageId}`, 'GATE_NOT_FOUND');
  }
}

export class StageNotActiveError extends ProcessWorkflowError {
  constructor(stageId: string, actualStatus: string) {
    super(`Stage ${stageId} is '${actualStatus}', expected 'in_progress'`, 'STAGE_NOT_ACTIVE');
  }
}

export class GateAlreadyApprovedError extends ProcessWorkflowError {
  constructor(gateId: string) {
    super(`Gate ${gateId} is already approved`, 'GATE_ALREADY_APPROVED');
  }
}

export class GatesPendingError extends ProcessWorkflowError {
  constructor(stageId: string, pendingGateIds: string[]) {
    super(
      `Cannot advance stage ${stageId}: gates still pending: ${pendingGateIds.join(', ')}`,
      'GATES_PENDING',
    );
  }
}

export class ChecklistIncompleteError extends ProcessWorkflowError {
  constructor(stageId: string, missingItemIds: string[]) {
    super(
      `Cannot advance stage ${stageId}: required checklist items unanswered: ${missingItemIds.join(', ')}`,
      'CHECKLIST_INCOMPLETE',
    );
  }
}

export class InstanceNotActiveError extends ProcessWorkflowError {
  constructor(instanceId: string, status: string) {
    super(`Instance ${instanceId} is '${status}', expected 'in_progress'`, 'INSTANCE_NOT_ACTIVE');
  }
}

export class WitnessRequiredError extends ProcessWorkflowError {
  constructor(gateId: string) {
    super(`Gate ${gateId} requires a witness signature (Sprint 8)`, 'WITNESS_REQUIRED');
  }
}

/** Thrown by stubs that are explicitly deferred to Sprint 8. */
export class NotImplementedInSprint7Error extends ProcessWorkflowError {
  constructor(feature: string) {
    super(`${feature} is not implemented in Sprint 7. See Sprint 8 plan.`, 'NOT_IMPLEMENTED_SPRINT7');
  }
}
