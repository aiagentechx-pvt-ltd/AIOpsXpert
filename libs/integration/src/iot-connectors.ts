import { Connector } from './index';
import { JsonObject, JsonValue, StandardEventType } from '@aiopsxpert/domain';
import { PublishEventInput } from '@aiopsxpert/event-bus';

/**
 * IoT inbound connectors.
 *
 * Design note: these adapters are PROTOCOL-AGNOSTIC — they expect already-decoded
 * JSON payloads. The actual transport (Modbus TCP poller, MQTT broker, vendor REST
 * webhook) is handled upstream by the API's `iot.controller.ts` + `mqtt-bridge.service.ts`.
 * That keeps connectors pure and testable, and matches how Indian factory IoT actually
 * works: an edge gateway polls the device and forwards JSON to the cloud.
 *
 * Each connector translates its vendor-specific shape into one or more
 * `iot.reading.received` events. The IoT ingestion service consumes those events and
 * writes them into `sensor_readings` + checks thresholds + auto-creates work orders.
 */

const IOT_READING_EVENT = 'iot.reading.received';

interface NormalizedReading {
  tenantId: string;
  deviceId: string;
  assetId: string;
  readingType: string;
  value: number;
  unit: string;
  timestamp: string; // ISO 8601
  quality: 'good' | 'bad' | 'uncertain';
  idempotencyKey?: string;
  sourceSystem: string;
  raw?: JsonObject;
}

function toEvent(reading: NormalizedReading): PublishEventInput {
  return {
    tenantId: reading.tenantId,
    eventType: IOT_READING_EVENT,
    sourceSystem: reading.sourceSystem,
    payload: reading as unknown as JsonObject,
  };
}

function asNumber(value: JsonValue | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asString(value: JsonValue | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function nowIso(value?: JsonValue): string {
  const candidate = asString(value);
  if (candidate) return new Date(candidate).toISOString();
  if (typeof value === 'number') return new Date(value).toISOString();
  return new Date().toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// Modbus TCP — edge gateway pushes already-decoded register reads as JSON.
// Expected payload shape:
//   {
//     tenantId, deviceId, assetId, gatewayId, polledAt,
//     registers: [
//       { name: "active_power_kw", address: 3054, value: 23.4, unit: "kW", scale: 0.1 },
//       { name: "voltage", address: 3028, value: 415, unit: "V" }
//     ]
//   }
// ─────────────────────────────────────────────────────────────────────────────

export class ModbusTcpConnector implements Connector {
  constructor(private readonly defaults: { sourceSystem?: string } = {}) {}

  async handleInbound(event: JsonObject): Promise<PublishEventInput[]> {
    const tenantId = asString(event['tenantId']);
    const deviceId = asString(event['deviceId']);
    const assetId = asString(event['assetId']);
    const polledAt = nowIso(event['polledAt'] as JsonValue);
    const registers = Array.isArray(event['registers']) ? (event['registers'] as JsonObject[]) : [];

    if (!tenantId || !deviceId || !assetId || registers.length === 0) {
      throw new Error('Modbus payload missing tenantId/deviceId/assetId/registers');
    }

    const events: PublishEventInput[] = [];
    for (const register of registers) {
      const rawValue = asNumber(register['value']);
      const scale = asNumber(register['scale']) ?? 1;
      if (rawValue === null) continue;

      const reading: NormalizedReading = {
        tenantId,
        deviceId,
        assetId,
        readingType: asString(register['name']) ?? `register_${asString(register['address']) ?? 'unknown'}`,
        value: rawValue * scale,
        unit: asString(register['unit']) ?? '',
        timestamp: polledAt,
        quality: 'good',
        idempotencyKey: `${deviceId}:${register['address']}:${polledAt}`,
        sourceSystem: this.defaults.sourceSystem ?? 'Modbus',
        raw: register,
      };
      events.push(toEvent(reading));
    }
    return events;
  }

  async sendOutbound(): Promise<JsonObject> {
    throw new Error('Modbus connector does not support outbound writes from MMS');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MQTT Sparkplug B — accepts already-decoded JSON form of Sparkplug payloads.
// Expected payload shape (from the MQTT bridge after protobuf decode):
//   {
//     tenantId, namespace: "spBv1.0/group_id/NDATA/edge_node_id",
//     deviceId, assetId,
//     metrics: [
//       { name: "active_power_kw", value: 23.4, unit: "kW", timestamp: 1715900000000 },
//       { name: "vibration_rms", value: 0.42, unit: "g" }
//     ],
//     seq: 142  // Sparkplug sequence number — used as idempotency key
//   }
// ─────────────────────────────────────────────────────────────────────────────

export class MqttSparkplugBConnector implements Connector {
  constructor(private readonly defaults: { sourceSystem?: string } = {}) {}

  async handleInbound(event: JsonObject): Promise<PublishEventInput[]> {
    const tenantId = asString(event['tenantId']);
    const deviceId = asString(event['deviceId']);
    const assetId = asString(event['assetId']);
    const seq = asNumber(event['seq']);
    const baseTimestamp = nowIso(event['timestamp'] as JsonValue);
    const metrics = Array.isArray(event['metrics']) ? (event['metrics'] as JsonObject[]) : [];

    if (!tenantId || !deviceId || !assetId || metrics.length === 0) {
      throw new Error('Sparkplug payload missing tenantId/deviceId/assetId/metrics');
    }

    const events: PublishEventInput[] = [];
    for (const metric of metrics) {
      const value = asNumber(metric['value']);
      if (value === null) continue;
      const name = asString(metric['name']);
      if (!name) continue;

      const metricTimestamp = nowIso(metric['timestamp'] as JsonValue) || baseTimestamp;
      const reading: NormalizedReading = {
        tenantId,
        deviceId,
        assetId,
        readingType: name,
        value,
        unit: asString(metric['unit']) ?? '',
        timestamp: metricTimestamp,
        quality: (asString(metric['quality']) as NormalizedReading['quality']) ?? 'good',
        idempotencyKey: seq !== null ? `${deviceId}:${seq}:${name}` : `${deviceId}:${metricTimestamp}:${name}`,
        sourceSystem: this.defaults.sourceSystem ?? 'Sparkplug',
        raw: metric,
      };
      events.push(toEvent(reading));
    }
    return events;
  }

  async sendOutbound(): Promise<JsonObject> {
    throw new Error('Sparkplug connector does not support outbound writes from MMS');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Vendor REST webhook — generic adapter for Schneider EcoStruxure, Siemens MindSphere,
// Delta DIAEnergie, etc. These vendors all POST JSON; only the shape differs.
//
// The adapter is configured with a JSONPath-style mapping that names each field.
// Example mapping for Schneider:
//   {
//     tenantId: 'header.x_tenant_id', deviceId: 'asset.id',
//     readingType: 'measurement.name', value: 'measurement.value',
//     unit: 'measurement.unit', timestamp: 'measurement.timestamp'
//   }
// ─────────────────────────────────────────────────────────────────────────────

export interface VendorWebhookMapping {
  tenantId: string;
  deviceId: string;
  assetId: string;
  readingType: string;
  value: string;
  unit?: string;
  timestamp?: string;
  idempotencyKey?: string;
}

export class VendorRestConnector implements Connector {
  constructor(
    private readonly mapping: VendorWebhookMapping,
    private readonly sourceSystem: string,
  ) {}

  async handleInbound(event: JsonObject): Promise<PublishEventInput | PublishEventInput[]> {
    // Some vendors batch readings into an array — accept both shapes.
    const items = Array.isArray(event['readings']) ? (event['readings'] as JsonObject[]) : [event];

    const events: PublishEventInput[] = [];
    for (const item of items) {
      const tenantId = asString(getPath(item, this.mapping.tenantId));
      const deviceId = asString(getPath(item, this.mapping.deviceId));
      const assetId = asString(getPath(item, this.mapping.assetId));
      const readingType = asString(getPath(item, this.mapping.readingType));
      const value = asNumber(getPath(item, this.mapping.value));

      if (!tenantId || !deviceId || !assetId || !readingType || value === null) {
        continue;
      }

      const reading: NormalizedReading = {
        tenantId,
        deviceId,
        assetId,
        readingType,
        value,
        unit: asString(this.mapping.unit && getPath(item, this.mapping.unit)) ?? '',
        timestamp: nowIso(this.mapping.timestamp ? getPath(item, this.mapping.timestamp) : undefined),
        quality: 'good',
        idempotencyKey: this.mapping.idempotencyKey
          ? asString(getPath(item, this.mapping.idempotencyKey))
          : undefined,
        sourceSystem: this.sourceSystem,
        raw: item,
      };
      events.push(toEvent(reading));
    }
    return events;
  }

  async sendOutbound(): Promise<JsonObject> {
    throw new Error('Vendor REST connector does not support outbound writes from MMS');
  }
}

function getPath(payload: JsonObject, path: string): JsonValue | undefined {
  return path.split('.').reduce<JsonValue | undefined>((current, part) => {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      return (current as JsonObject)[part];
    }
    return undefined;
  }, payload);
}

// ─────────────────────────────────────────────────────────────────────────────
// OPC-UA — accepts JSON payloads forwarded by an edge OPC-UA client
// (e.g., node-opcua, Unified Automation SDK, or a PLC vendor gateway).
//
// Two payload shapes are supported:
//
//  1. Subscription data-change (default):
//     {
//       tenantId, deviceId, assetId, serverId,
//       nodes: [
//         { nodeId: "ns=2;i=2087", displayName: "active_power_kw", value: 23.4, unit: "kW",
//           statusCode: 0, sourceTimestamp: "2026-05-18T09:30:00Z" }
//       ]
//     }
//
//  2. Single historical read (batch from ReadRaw/ReadProcessed):
//     {
//       tenantId, deviceId, assetId, serverId,
//       nodeId: "ns=2;i=2087", displayName: "active_power_kw", unit: "kW",
//       values: [
//         { value: 22.1, statusCode: 0, sourceTimestamp: "2026-05-18T09:00:00Z" },
//         { value: 23.4, statusCode: 0, sourceTimestamp: "2026-05-18T09:30:00Z" }
//       ]
//     }
//
// OPC-UA Good status code is 0 (0x00000000). Any non-zero value sets quality = 'bad'.
// ─────────────────────────────────────────────────────────────────────────────

export class OpcUaConnector implements Connector {
  constructor(private readonly defaults: { sourceSystem?: string } = {}) {}

  async handleInbound(event: JsonObject): Promise<PublishEventInput[]> {
    const tenantId = asString(event['tenantId']);
    const deviceId = asString(event['deviceId']);
    const assetId = asString(event['assetId']);
    const serverId = asString(event['serverId']) ?? 'opc-ua';

    if (!tenantId || !deviceId || !assetId) {
      throw new Error('OPC-UA payload missing tenantId/deviceId/assetId');
    }

    const events: PublishEventInput[] = [];

    // Shape 1: subscription data-change (array of nodes)
    if (Array.isArray(event['nodes'])) {
      for (const node of event['nodes'] as JsonObject[]) {
        const extracted = this.extractNode(tenantId, deviceId, assetId, serverId, node);
        if (extracted) events.push(toEvent(extracted));
      }
      if (events.length === 0) {
        throw new Error('OPC-UA nodes array contained no valid readings');
      }
      return events;
    }

    // Shape 2: historical read (single nodeId + values array)
    if (Array.isArray(event['values'])) {
      const displayName = asString(event['displayName']) ?? asString(event['nodeId']) ?? 'unknown';
      const unit = asString(event['unit']) ?? '';
      const nodeId = asString(event['nodeId']) ?? 'unknown';

      for (const entry of event['values'] as JsonObject[]) {
        const value = asNumber(entry['value']);
        if (value === null) continue;
        const statusCode = asNumber(entry['statusCode']) ?? 0;
        const timestamp = nowIso(entry['sourceTimestamp'] as JsonValue);

        const reading: NormalizedReading = {
          tenantId,
          deviceId,
          assetId,
          readingType: displayName,
          value,
          unit,
          timestamp,
          quality: statusCode === 0 ? 'good' : 'bad',
          idempotencyKey: `${deviceId}:${nodeId}:${timestamp}`,
          sourceSystem: this.defaults.sourceSystem ?? `OPC-UA:${serverId}`,
          raw: entry,
        };
        events.push(toEvent(reading));
      }
      if (events.length === 0) {
        throw new Error('OPC-UA values array contained no valid readings');
      }
      return events;
    }

    throw new Error('OPC-UA payload must contain either "nodes" or "values" array');
  }

  async sendOutbound(): Promise<JsonObject> {
    throw new Error('OPC-UA connector does not support outbound writes from MMS');
  }

  private extractNode(
    tenantId: string,
    deviceId: string,
    assetId: string,
    serverId: string,
    node: JsonObject,
  ): NormalizedReading | null {
    const value = asNumber(node['value']);
    if (value === null) return null;

    const displayName = asString(node['displayName']) ?? asString(node['nodeId']) ?? 'unknown';
    const nodeId = asString(node['nodeId']) ?? displayName;
    const statusCode = asNumber(node['statusCode']) ?? 0;
    const timestamp = nowIso(node['sourceTimestamp'] as JsonValue);

    return {
      tenantId,
      deviceId,
      assetId,
      readingType: displayName,
      value,
      unit: asString(node['unit']) ?? '',
      timestamp,
      quality: statusCode === 0 ? 'good' : 'bad',
      idempotencyKey: `${deviceId}:${nodeId}:${timestamp}`,
      sourceSystem: this.defaults.sourceSystem ?? `OPC-UA:${serverId}`,
      raw: node,
    };
  }
}

// Re-export the event type so consumers don't have to remember the string.
export { IOT_READING_EVENT };
