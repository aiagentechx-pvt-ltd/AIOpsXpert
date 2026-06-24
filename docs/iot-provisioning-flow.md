# IoT Device Provisioning Flow

This document describes the secure process for onboarding new sensor devices and gateways into the MMS platform.

## 1. Request Provisioning Token
The administrator or technician requests a short-lived provisioning token from the MMS API.
- **Endpoint**: `POST /api/v1/iot/provisioning/token`
- **Auth**: JWT (Admin/Manager role)
- **Response**: `{ "token": "uuid-token" }`

## 2. Hardware Configuration
The token is entered into the physical device (via local web config or serial interface) along with:
- `tenantId`
- `deviceId` (optional, can be generated)
- `mqtt_broker_url`

## 3. Registration Handshake
The device sends a registration request to the MMS API using the provisioning token.
- **Endpoint**: `POST /api/v1/iot/provisioning/register`
- **Payload**:
  ```json
  {
    "tenantId": "...",
    "token": "...",
    "assetId": "...",
    "siteId": "...",
    "deviceType": "vibration",
    "protocol": "mqtt"
  }
  ```
- **Response**: Returns a permanent **API Key** (Hashed on server) and confirms MQTT topics.

## 4. Secure Connection
The device connects to the MQTT broker using its `deviceId` as username and the `API Key` as password.
- **Topic Path**: `tenant/{tenantId}/site/{siteId}/device/{deviceId}/telemetry`
- **Security**: Mandatory TLS (Port 8883) and ACL enforcement at the broker level.

## 5. Heartbeat & Ingestion
The `MqttBridgeService` in MMS Core validates the connection, listens for telemetry, and updates the `lastHeartbeat` timestamp on each message. If no message is received for a configured timeout, the system flags the device as "Offline".
