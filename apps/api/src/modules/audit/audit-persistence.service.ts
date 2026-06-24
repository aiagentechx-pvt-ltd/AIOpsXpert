import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import {
  EVENT_BUS,
  EventBus,
  AUDIT_LOG_REPOSITORY,
  AuditLogRepository,
  ELECTRONIC_SIGNATURE_REPOSITORY,
  ElectronicSignatureRepository,
  AuditLog,
  IntegrationEvent,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

/**
 * Persists audit-relevant domain events into the `audit_log` table.
 *
 * Two subscription tiers:
 *   1. `audit.*`     — explicit audit events emitted by AppAuditService.
 *   2. business.*    — mutations on core aggregates (work orders, tasks, calibration,
 *                      inspection, vendor, inventory, work request). Each one is
 *                      synthesized into an AuditLog so we have a paper trail without
 *                      every service having to call AppAuditService directly.
 *
 * Persistence is best-effort: a single failure must not crash the publishing path.
 * We log and swallow — the upstream event bus is the source of truth for retries.
 */
@Injectable()
export class AuditPersistenceService implements OnModuleInit {
  private readonly logger = new Logger(AuditPersistenceService.name);

  /**
   * Event-type prefixes that should produce audit entries automatically.
   * Add new aggregates here as they ship.
   */
  private static readonly AUDITED_PREFIXES = [
    'audit.',
    'work-order.',
    'workorder.',
    'task.',
    'assignment.',
    'calibration.',
    'inspection.',
    'work-request.',
    'workrequest.',
    'inventory.',
    'spare-part.',
    'purchase-order.',
    'vendor.',
    'asset.',
    'asset-transfer.',
    'pm.',
    'preventive-maintenance.',
    'automation.',
    'escalation.',
    'sla.',
  ];

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLogRepo: AuditLogRepository,
    @Inject(ELECTRONIC_SIGNATURE_REPOSITORY) private readonly signatureRepo: ElectronicSignatureRepository,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe('*', (event) => this.handleEvent(event));
  }

  private async handleEvent(event: IntegrationEvent): Promise<void> {
    const eventType = String(event.eventType);
    if (!this.shouldAudit(eventType)) return;

    try {
      const log = this.buildAuditLog(event);
      await this.auditLogRepo.save(log);
    } catch (err) {
      this.logger.error(
        `Failed to persist audit log for event ${eventType} (tenant=${event.tenantId}, correlation=${event.correlationId})`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }

  private shouldAudit(eventType: string): boolean {
    return AuditPersistenceService.AUDITED_PREFIXES.some((prefix) => eventType.startsWith(prefix));
  }

  private buildAuditLog(event: IntegrationEvent): AuditLog {
    const payload = (event.payload ?? {}) as Record<string, unknown>;
    const isExplicitAudit = String(event.eventType).startsWith('audit.');

    const { entityType, entityId, action } = isExplicitAudit
      ? {
          entityType: (payload['entityType'] as string) ?? 'Unknown',
          entityId: (payload['entityId'] as string) ?? 'unknown',
          action: (payload['action'] as string) ?? String(event.eventType),
        }
      : deriveEntityFromEvent(event);

    return {
      id: createId('aud'),
      tenantId: event.tenantId,
      userId: (payload['userId'] as string) || (payload['performedBy'] as string) || 'system',
      action,
      entityType,
      entityId,
      changes: {
        eventType: String(event.eventType),
        sourceSystem: event.sourceSystem,
        correlationId: event.correlationId,
        requestId: event.requestId,
        traceId: event.traceId,
        payload: event.payload,
      },
      ipAddress: (payload['ipAddress'] as string) || 'system',
      userAgent: (payload['userAgent'] as string) || 'event-bus',
      timestamp: event.createdAt instanceof Date ? event.createdAt : new Date(),
    };
  }
}

/**
 * Heuristic mapping from a business event type to an (entityType, entityId, action) tuple.
 * Convention: event types follow `<aggregate>.<action>` (e.g. `work-order.created`,
 * `calibration.completed`). Falls back to the raw event type if the convention is not met.
 */
function deriveEntityFromEvent(event: IntegrationEvent): { entityType: string; entityId: string; action: string } {
  const payload = (event.payload ?? {}) as Record<string, unknown>;
  const [aggregateRaw, ...actionParts] = String(event.eventType).split('.');
  const aggregate = toPascalCase(aggregateRaw);
  const action = actionParts.length > 0 ? actionParts.join('.') : 'unknown';

  const candidateIdKeys = [
    `${aggregateRaw}Id`,
    `${camelCase(aggregateRaw)}Id`,
    'id',
    'entityId',
    'workOrderId',
    'taskId',
    'assetId',
  ];
  let entityId = 'unknown';
  for (const key of candidateIdKeys) {
    const value = payload[key];
    if (typeof value === 'string' && value.length > 0) {
      entityId = value;
      break;
    }
  }

  return { entityType: aggregate, entityId, action };
}

function toPascalCase(value: string): string {
  return value
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function camelCase(value: string): string {
  const pascal = toPascalCase(value);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}
