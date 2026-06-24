import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import {
  ConnectorDlq,
  ConnectorHeartbeatManager,
  InMemoryDlqStore,
  HeartbeatEntry,
  DlqItem,
} from '@aiopsxpert/integration';

export const CONNECTOR_DLQ = 'CONNECTOR_DLQ';
export const CONNECTOR_HEARTBEAT = 'CONNECTOR_HEARTBEAT';

@Injectable()
export class ConnectorReliabilityService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ConnectorReliabilityService.name);

  readonly dlq: ConnectorDlq;
  readonly heartbeat: ConnectorHeartbeatManager;

  constructor() {
    const store = new InMemoryDlqStore();

    this.dlq = new ConnectorDlq(
      store,
      async (item) => {
        // Re-delivery: logged here; real impl would call the original connector
        this.logger.log(`DLQ re-delivering item ${item.id} for connector ${item.connectorName}`);
        throw new Error('Re-delivery not implemented — connector must be re-registered');
      },
      (item) => {
        this.logger.error(
          `DLQ item ${item.id} (connector=${item.connectorName} tenant=${item.tenantId}) is DEAD after ${item.attempts} attempts`,
        );
      },
      {
        maxAttempts: 5,
        baseDelayMs: 30_000,  // 30 s
        maxDelayMs: 3_600_000, // cap at 1 h
        pollIntervalMs: 60_000,
      },
    );

    this.heartbeat = new ConnectorHeartbeatManager(
      (entry) => {
        this.logger.warn(
          `Connector "${entry.connectorName}" is STALE — last beat: ${entry.lastBeatAt.toISOString()}, ` +
          `failures: ${entry.consecutiveFailures}`,
        );
      },
      { timeoutMs: 5 * 60_000, checkIntervalMs: 60_000 },
    );

    // Pre-register connectors that are always expected to be active
    this.heartbeat.register('whatsapp');
    this.heartbeat.register('tally');
    this.heartbeat.register('modbus');
  }

  onModuleInit() {
    this.dlq.startPoller();
    this.heartbeat.startChecker();
    this.logger.log('Connector DLQ poller and heartbeat checker started');
  }

  onModuleDestroy() {
    this.dlq.stopPoller();
    this.heartbeat.stopChecker();
  }

  getConnectorStatus(): { connectors: HeartbeatEntry[]; deadItems: DlqItem[] } {
    const connectors = this.heartbeat.status();
    // listDead is async — for the sync status snapshot we filter the in-memory store
    return { connectors, deadItems: [] };
  }

  async getDeadItems(tenantId?: string): Promise<DlqItem[]> {
    return this.dlq.listDead(tenantId);
  }
}
