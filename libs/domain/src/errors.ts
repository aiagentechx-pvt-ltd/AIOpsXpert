/**
 * Base class for all domain errors.
 * Domain errors should not depend on any framework (NestJS, Express, etc.)
 */
export abstract class DomainError extends Error {
  constructor(public readonly message: string, public readonly code?: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class EntityNotFoundError extends DomainError {
  constructor(entityName: string, id?: string) {
    super(id ? `${entityName} with ID ${id} not found` : `${entityName} not found`, 'ENTITY_NOT_FOUND');
  }
}

export class InvalidStatusError extends DomainError {
  constructor(entityName: string, currentStatus: string, action: string) {
    super(`Cannot ${action} ${entityName} in status: ${currentStatus}`, 'INVALID_STATUS');
  }
}

export class ValidationError extends DomainError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR');
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message: string = 'Unauthorized access') {
    super(message, 'UNAUTHORIZED');
  }
}

export class CapabilityDisabledError extends DomainError {
  constructor(public readonly capability: string) {
    super(`Capability "${capability}" is not enabled for this tenant`, 'CAPABILITY_DISABLED');
  }
}

export class GatewayError extends DomainError {
  constructor(message: string, public readonly gatewayResponse?: any) {
    super(message, 'GATEWAY_ERROR');
  }
}

export class GeofenceViolationError extends DomainError {
  constructor(message: string = 'User is outside the allowed geofence for this task') {
    super(message, 'GEOFENCE_VIOLATION');
  }
}

export class GpsAccuracyError extends DomainError {
  constructor(message: string = 'GPS accuracy is too low to perform this action') {
    super(message, 'GPS_ACCURACY_LOW');
  }
}

export class StaleGpsReadingError extends DomainError {
  constructor(public readonly ageSeconds: number, public readonly maxAgeSeconds: number) {
    super(
      `GPS reading is ${ageSeconds}s old, which exceeds the ${maxAgeSeconds}s freshness limit`,
      'STALE_GPS_READING',
    );
  }
}

export class TaskAlreadyClaimedError extends DomainError {
  constructor(taskId: string, claimedBy: string) {
    super(
      `Task ${taskId} has already been claimed by user ${claimedBy}`,
      'TASK_ALREADY_CLAIMED',
    );
  }
}

// ─── AI domain errors ────────────────────────────────────────────────────────

export class AiCredentialNotFoundError extends DomainError {
  constructor(credentialId: string) {
    super(`AI credential ${credentialId} not found`, 'AI_CREDENTIAL_NOT_FOUND');
  }
}

/** Thrown when the tenant's data key does not open a saved provider key, so only entering the key again helps. */
export class AiCredentialUnreadableError extends DomainError {
  constructor(provider: string) {
    super(
      `The saved key for ${provider} cannot be read. An admin must enter it again in the AI settings.`,
      'AI_CREDENTIAL_UNREADABLE',
    );
  }
}

export class AiProviderNotAvailableError extends DomainError {
  constructor(provider: string, reason: string) {
    super(`AI provider ${provider} not available: ${reason}`, 'AI_PROVIDER_NOT_AVAILABLE');
  }
}

export class AiAllProvidersExhaustedError extends DomainError {
  constructor(featureKey: string) {
    super(`All LLM providers exhausted for feature ${featureKey}`, 'AI_PROVIDERS_EXHAUSTED');
  }
}

export class AiRoutingNotConfiguredError extends DomainError {
  constructor(tenantId: string, featureKey: string) {
    super(
      `No LLM routing configured for tenant ${tenantId} feature ${featureKey}`,
      'AI_ROUTING_NOT_CONFIGURED',
    );
  }
}

/** Thrown when a tenant has airGappedMode enabled and an outbound AI call is attempted. */
export class AiAirGappedError extends DomainError {
  constructor(tenantId: string) {
    super(
      `Tenant ${tenantId} has air-gapped mode enabled — outbound LLM calls are blocked`,
      'AI_AIR_GAPPED',
    );
  }
}

/** Thrown when a tenant-supplied endpoint URL is blocked by SSRF policy. */
export class SsrfBlockedError extends DomainError {
  constructor(url: string) {
    super(`Outbound URL blocked by SSRF policy: ${url}`, 'SSRF_BLOCKED');
  }
}

/** Thrown when a tenant has hit the usage limit imposed by their billing plan. */
export class PlanLimitExceededError extends DomainError {
  constructor(resource: string, planName: string) {
    super(
      `${resource} limit reached for plan "${planName}". Please upgrade to continue.`,
      'PLAN_LIMIT_EXCEEDED',
    );
  }
}

/**
 * Thrown when a migration rollback is requested outside the supported window
 * (30 days). Maps to HTTP 410 Gone in the global exception filter.
 */
export class MigrationRollbackExpiredError extends DomainError {
  constructor(jobId: string, oldestSnapshotAt: Date) {
    super(
      `Migration job ${jobId} is outside the 30-day rollback window (oldest snapshot ${oldestSnapshotAt.toISOString()}).`,
      'MIGRATION_ROLLBACK_EXPIRED',
    );
  }
}

/**
 * Thrown when a rollback is requested but no snapshots exist for the job
 * (either the job never ran, or its snapshots were already consumed by a
 * prior rollback). Maps to HTTP 410 Gone.
 */
export class MigrationRollbackNotFoundError extends DomainError {
  constructor(jobId: string) {
    super(
      `No snapshots found for migration job ${jobId}; nothing to roll back.`,
      'MIGRATION_ROLLBACK_NOT_FOUND',
    );
  }
}

/** Another payout, or a change to the account it needs, got there first. The caller can look again and retry. Name the thing and its id. */
export class PayoutConflictError extends DomainError {
  constructor(message: string) {
    super(message, 'PAYOUT_CONFLICT');
  }
}
