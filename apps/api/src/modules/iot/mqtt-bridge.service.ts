import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
// @ts-ignore
import * as mqtt from 'mqtt';
import { IoTIngestionService } from './iot-ingestion.service';
import { MqttIngestHandler } from '@aiopsxpert/iot';

@Injectable()
export class MqttBridgeService implements OnModuleInit, OnModuleDestroy {
  private client: any | null = null;
  private readonly logger = new Logger(MqttBridgeService.name);
  constructor(
    private readonly ingestionService: IoTIngestionService,
    private readonly ingestHandler: MqttIngestHandler
  ) {}

  onModuleInit() {
    const brokerUrl = process.env.MQTT_BROKER_URL;
    if (!brokerUrl) {
      this.logger.warn('MQTT_BROKER_URL not set — MQTT Bridge disabled');
      return;
    }

    const username = process.env.MQTT_USERNAME;
    const password = process.env.MQTT_PASSWORD;

    this.logger.log(`Connecting to MQTT broker at ${brokerUrl}`);

    try {
      this.client = (mqtt as any).connect(brokerUrl, {
        username,
        password,
        clientId: `mms-core-${Math.random().toString(16).substring(2, 8)}`,
        clean: false // keep session for QoS > 0
      });

      this.client.on('connect', () => {
        this.logger.log('Connected to MQTT broker successfully');
        // Subscribe to all tenant telemetry: tenant/+/site/+/device/+/telemetry
        this.client?.subscribe('tenant/+/site/+/device/+/telemetry', { qos: 1 });
      });

      this.client.on('message', async (topic: string, payload: Buffer) => {
        try {
          await this.handleMessage(topic, payload.toString());
        } catch (err) {
          this.logger.error(`Failed to process message on topic ${topic}`, err);
        }
      });

      this.client.on('error', (err: any) => {
        this.logger.error('MQTT Client Error', err);
      });
    } catch (err) {
      this.logger.error('Failed to initialize MQTT connection', err);
    }
  }

  onModuleDestroy() {
    if (this.client) {
      this.client.end();
      this.logger.log('Disconnected from MQTT broker');
    }
  }

  private async handleMessage(topic: string, message: string) {
    // Topic format: tenant/{tenantId}/site/{siteId}/device/{deviceId}/telemetry
    const parts = topic.split('/');
    if (parts.length < 7 || parts[0] !== 'tenant') return;

    const tenantId = parts[1];
    
    let payload;
    try {
      payload = JSON.parse(message);
    } catch (e) {
      this.logger.warn(`Invalid JSON payload on topic ${topic}`);
      return;
    }

    const readings = this.ingestHandler.parse(payload, tenantId);
    
    if (readings.length > 0) {
      await this.ingestionService.processReadings(tenantId, readings);
    }
  }
}
