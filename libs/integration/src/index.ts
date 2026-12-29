import {
  DataMapping,
  Integration,
  IntegrationLog,
  IntegrationStatus,
  JsonObject,
  JsonValue,
  StandardEventType,
} from '@aiopsxpert/domain';
import { EventBus, PublishEventInput } from '@aiopsxpert/event-bus';
import { Clock, createId, isRecord, systemClock } from '@aiopsxpert/utils';

export interface Connector {
  handleInbound(event: JsonObject): Promise<PublishEventInput | PublishEventInput[]>;
  sendOutbound(data: JsonObject): Promise<JsonObject>;
}

export interface ConnectorRegistration {
  name: string;
  systemType: string;
  version: string;
  factory: () => Connector;
}

export class ConnectorRegistry {
  private readonly registrations = new Map<string, ConnectorRegistration>();

  register(registration: ConnectorRegistration): void {
    const key = this.getKey(registration.name, registration.version);
    this.registrations.set(key, registration);
  }

  resolve(name: string, version: string): Connector {
    const registration = this.registrations.get(this.getKey(name, version));
    if (!registration) {
      throw new Error(`Connector ${name}@${version} is not registered`);
    }

    return registration.factory();
  }

  list(): ConnectorRegistration[] {
    return [...this.registrations.values()];
  }

  private getKey(name: string, version: string): string {
    return `${name}:${version}`;
  }
}

export class MappingEngine {
  apply(payload: JsonObject, mappings: DataMapping[]): JsonObject {
    const output: JsonObject = {};

    for (const mapping of mappings) {
      const sourceValue = this.getPath(payload, mapping.sourceField);
      const transformed = this.transform(sourceValue, mapping.transformationRule);
      this.setPath(output, mapping.targetField, transformed);
    }

    return output;
  }

  private transform(value: JsonValue | undefined, rule?: string): JsonValue {
    if (!rule || value === undefined) {
      return value ?? null;
    }

    if (rule === 'uppercase' && typeof value === 'string') {
      return value.toUpperCase();
    }

    if (rule === 'lowercase' && typeof value === 'string') {
      return value.toLowerCase();
    }

    if (rule === 'number') {
      return Number(value);
    }

    if (rule.startsWith('literal:')) {
      return rule.replace('literal:', '');
    }

    return value;
  }

  private getPath(payload: JsonObject, path: string): JsonValue | undefined {
    return path.split('.').reduce<JsonValue | undefined>((current, part) => {
      if (!isRecord(current)) {
        return undefined;
      }
      return current[part] as JsonValue | undefined;
    }, payload);
  }

  private setPath(output: JsonObject, path: string, value: JsonValue): void {
    const parts = path.split('.');
    let cursor: JsonObject = output;

    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        cursor[part] = value;
        return;
      }

      if (!isRecord(cursor[part])) {
        cursor[part] = {};
      }

      cursor = cursor[part] as JsonObject;
    });
  }
}

export interface RetryOptions {
  maxRetries: number;
  baseDelayMs: number;
}

export class RetryEngine {
  constructor(private readonly options: RetryOptions = { maxRetries: 3, baseDelayMs: 250 }) {}

  async execute<T>(operation: () => Promise<T>, onRetry?: (attempt: number, error: Error) => void): Promise<T> {
    let attempt = 0;
    let lastError: Error | undefined;

    while (attempt <= this.options.maxRetries) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt === this.options.maxRetries) {
          break;
        }

        attempt += 1;
        onRetry?.(attempt, lastError);
        await this.delay(this.options.baseDelayMs * 2 ** (attempt - 1));
      }
    }

    throw lastError ?? new Error('Retry operation failed');
  }

  private async delay(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export interface HandleInboundInput {
  integration: Integration;
  eventType: StandardEventType | string;
  sourcePayload: JsonObject;
  mappings: DataMapping[];
  connector?: Connector;
  correlationId?: string;
}

export class IntegrationOrchestrator {
  private readonly logs: IntegrationLog[] = [];

  constructor(
    private readonly eventBus: EventBus,
    private readonly mappingEngine = new MappingEngine(),
    private readonly retryEngine = new RetryEngine(),
    private readonly clock: Clock = systemClock,
  ) {}

  async handleInbound(input: HandleInboundInput): Promise<IntegrationLog> {
    const log = this.createLog(input.integration, input.eventType, input.sourcePayload, IntegrationStatus.Processing);
    this.logs.push(log);

    if (!input.integration.isActive) {
      log.status = IntegrationStatus.Failure;
      log.errorMessage = 'Integration is inactive';
      return log;
    }

    try {
      const mappedPayload = this.mappingEngine.apply(input.sourcePayload, input.mappings);
      await this.retryEngine.execute(
        async () => {
          const connectorEvents = input.connector ? await input.connector.handleInbound(mappedPayload) : undefined;
          const events = connectorEvents
            ? Array.isArray(connectorEvents)
              ? connectorEvents
              : [connectorEvents]
            : [
                {
                  tenantId: input.integration.tenantId,
                  eventType: input.eventType,
                  sourceSystem: input.integration.systemName,
                  payload: mappedPayload,
                  correlationId: input.correlationId,
                },
              ];

          for (const event of events) {
            await this.eventBus.publish({
              ...event,
              tenantId: event.tenantId ?? input.integration.tenantId,
              correlationId: event.correlationId ?? input.correlationId,
            });
          }
        },
        (attempt, error) => {
          log.retryCount = attempt;
          log.status = IntegrationStatus.Retrying;
          log.errorMessage = error.message;
        },
      );

      log.status = IntegrationStatus.Success;
      log.payload = mappedPayload;
      log.timestamp = this.clock();
      return log;
    } catch (error) {
      log.status = IntegrationStatus.Failure;
      log.errorMessage = error instanceof Error ? error.message : String(error);
      log.timestamp = this.clock();
      return log;
    }
  }

  listLogs(): IntegrationLog[] {
    return [...this.logs];
  }

  private createLog(
    integration: Integration,
    eventType: StandardEventType | string,
    payload: JsonObject,
    status: IntegrationStatus,
  ): IntegrationLog {
    return {
      id: createId('intlog'),
      tenantId: integration.tenantId,
      integrationId: integration.id,
      eventType: String(eventType),
      payload,
      status,
      retryCount: 0,
      timestamp: this.clock(),
    };
  }
}

export class MesConnector implements Connector {
  async handleInbound(event: JsonObject): Promise<PublishEventInput> {
    return {
      tenantId: String(event.tenantId ?? 'default'),
      eventType: StandardEventType.DowntimeDetected,
      sourceSystem: 'MES',
      payload: event,
    };
  }

  async sendOutbound(data: JsonObject): Promise<JsonObject> {
    return { accepted: true, data };
  }
}
export * from './payment-gateways';
export * from './tally.connector';
export * from './razorpay.connector';
export * from './razorpay-payout.client';
export * from './console-email-transport';
export * from './iot-connectors';
export * from './connector-reliability';
